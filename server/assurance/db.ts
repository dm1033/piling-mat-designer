import { TRPCError } from "@trpc/server";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { getDb } from "../db";

export type Db = MySql2Database<Record<string, never>>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * The assurance records are the evidence. If the database is unavailable
 * these operations fail loudly; none of them degrades to doing nothing.
 */
export async function requireDb(): Promise<Db> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
  return db as unknown as Db;
}

/** For reads that have a safe answer without the database. */
export async function optionalDb(): Promise<Db | undefined> {
  return ((await getDb()) as unknown as Db | null) ?? undefined;
}

export function isDuplicateKey(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | undefined;
  return e?.code === "ER_DUP_ENTRY" || e?.cause?.code === "ER_DUP_ENTRY";
}

export function affectedRows(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  return Number((header as { affectedRows?: number } | undefined)?.affectedRows ?? 0);
}
