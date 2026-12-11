/**
 * A real database for the tests that need one: locking, unique keys and
 * transactions cannot be tested against a stand-in.
 *
 * Set TEST_DATABASE_URL to a MySQL or MariaDB database whose name ends in
 * "_test". Every table in it is dropped and rebuilt from the migrations, so
 * the name check is there to make pointing this at a real database hard.
 */
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import type { Db } from "./db";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

export function assertDisposable(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!/_test$/.test(name)) {
    throw new Error(`Refusing to run destructive tests against database "${name}": its name must end in _test.`);
  }
}

export interface TestDatabase {
  db: Db;
  pool: mysql.Pool;
  /** Empties every table and restarts the audit chain. */
  clear(): Promise<void>;
  close(): Promise<void>;
}

export async function freshDatabase(): Promise<TestDatabase> {
  if (!TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");
  assertDisposable(TEST_DATABASE_URL);

  const pool = mysql.createPool({ uri: TEST_DATABASE_URL, connectionLimit: 12 });
  const tables = async () => ((await pool.query("SHOW TABLES"))[0] as Record<string, string>[]).map(r => Object.values(r)[0]);

  for (const t of await tables()) await pool.query(`DROP TABLE \`${t}\``);
  const db = drizzle(pool) as unknown as Db;
  await migrate(db as never, { migrationsFolder: "drizzle" });

  return {
    db,
    pool,
    async clear() {
      for (const t of await tables()) {
        if (t === "__drizzle_migrations") continue;
        await pool.query(`TRUNCATE TABLE \`${t}\``);
      }
      await pool.query("INSERT INTO `audit_head` (`id`, `seq`, `hash`) VALUES (1, 0, REPEAT('0', 64))");
    },
    async close() {
      await pool.end();
    },
  };
}
