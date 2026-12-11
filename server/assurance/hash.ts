import { createHash } from "node:crypto";
import { canonicalJson } from "../../shared/canonical";

export function sha256Hex(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/** Canonical text of a value and the hash of that text, always derived together. */
export function canonicalWithHash(value: unknown): { text: string; hash: string } {
  const text = canonicalJson(value);
  return { text, hash: sha256Hex(text) };
}

export function utcNow(): string {
  return new Date().toISOString();
}

export const HASH_PATTERN = /^[0-9a-f]{64}$/;
