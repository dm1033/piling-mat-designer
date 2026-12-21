// Exercise the real S3 adapter against a private, loopback-only HTTPS stub.
// This checks write-once semantics and read-back, not IAM or storage retention.
import { createServer } from "node:https";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { vi } from "vitest";

export async function localArchive(tls: { key: Buffer; cert: Buffer }) {
  const bucket = "review-test";
  const objects = new Map<string, Buffer>();
  const counts = { writes: 0, duplicates: 0, reads: 0 };
  let corrupt = false;
  const server = createServer(tls, async (req, res) => {
    const path = new URL(req.url!, "https://127.0.0.1").pathname;
    const fail = (status: number) => {
      res.writeHead(status, { "Content-Type": "application/xml" });
      res.end("<Error><Code>Fixture</Code></Error>");
    };
    if (
      !req.headers.authorization ||
      !path.startsWith("/" + bucket + "/issued/")
    )
      return fail(403);
    if (req.method === "PUT") {
      if (
        req.headers["if-none-match"] !== "*" ||
        req.headers["content-type"] !== "application/pdf" ||
        req.headers["cache-control"] !== "private, no-store" ||
        req.headers["x-amz-acl"]
      )
        return fail(400);
      const parts: Buffer[] = [];
      for await (const part of req) parts.push(part);
      if (objects.has(path)) {
        counts.duplicates++;
        return fail(412);
      }
      counts.writes++;
      objects.set(path, Buffer.concat(parts));
      res.writeHead(200);
      return res.end();
    }
    if (req.method === "GET" && objects.has(path)) {
      counts.reads++;
      res.writeHead(200, { "Content-Type": "application/pdf" });
      return res.end(corrupt ? Buffer.from("different") : objects.get(path));
    }
    fail(404);
  });
  await once(server.listen(0, "127.0.0.1"), "listening");
  const endpoint =
    "https://127.0.0.1:" + (server.address() as AddressInfo).port;
  const vars = {
    S3_ENDPOINT: endpoint,
    S3_REGION: "eu-west-2",
    S3_BUCKET: bucket,
    S3_FORCE_PATH_STYLE: "1",
    AWS_ACCESS_KEY_ID: randomUUID(),
    AWS_SECRET_ACCESS_KEY: randomUUID(),
    AWS_EC2_METADATA_DISABLED: "true",
  };
  for (const [name, value] of Object.entries(vars)) vi.stubEnv(name, value);
  vi.stubEnv("AWS_SESSION_TOKEN", undefined);
  vi.stubEnv("AWS_PROFILE", undefined);
  return {
    counts,
    objects,
    close() {
      server.close();
    },
    corruptRead() {
      corrupt = true;
    },
  };
}
