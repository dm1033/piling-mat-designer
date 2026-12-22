// A self-contained loopback rehearsal. The child trusts a one-day certificate
// for 127.0.0.1 so Nodemailer exercises verified STARTTLS without a real relay.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = mkdtempSync(join(tmpdir(), "bre470-mail-"));
try {
  const cert = join(directory, "cert.pem");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=127.0.0.1",
      "-addext",
      "subjectAltName=IP:127.0.0.1",
      "-keyout",
      join(directory, "key.pem"),
      "-out",
      cert,
    ],
    { stdio: "pipe" }
  );
  execFileSync(
    "pnpm",
    ["exec", "vitest", "run", "--config", "vitest.integration.config.ts"],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NODE_EXTRA_CA_CERTS: cert,
        NODE_TLS_REJECT_UNAUTHORIZED: "1",
        BRE470_LOCAL_REHEARSAL: directory,
      },
    }
  );
} finally {
  rmSync(directory, { recursive: true, force: true });
}
