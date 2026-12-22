import { randomBytes } from "node:crypto";
import type { Request } from "express";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { COOKIE_NAME } from "@shared/const";
import { authenticateRequest, signToken } from "../_core/sdk";

const lookup = vi.hoisted(() => vi.fn());
vi.mock("../db", () => ({ getUserByOpenId: lookup }));

beforeEach(() => {
  vi.stubEnv("AUTH_PROVIDER", "manus");
  vi.stubEnv("VITE_APP_ID", "fixture");
  vi.stubEnv("PUBLIC_ORIGIN", "https://calculator.example.test");
  vi.stubEnv("OWNER_OPEN_ID", "owner");
  vi.stubEnv("JWT_SECRET", randomBytes(32).toString("hex"));
});

afterEach(() => {
  vi.unstubAllEnvs();
  lookup.mockReset();
});

async function signedRequest(sub: string) {
  const token = await signToken("session", { sub });
  return { headers: { cookie: COOKIE_NAME + "=" + token } } as Request;
}

it("ignores existing sessions when sign-in is disabled", async () => {
  const req = await signedRequest("owner");
  vi.stubEnv("AUTH_PROVIDER", "disabled");
  expect(await authenticateRequest(req)).toBeNull();
  expect(lookup).not.toHaveBeenCalled();
});

it.each([
  ["VITE_APP_ID", "different-project"],
  ["PUBLIC_ORIGIN", "https://preview.example.test"],
])(
  "rejects a session after %s changes before any database call",
  async (key, value) => {
    const req = await signedRequest("owner");
    vi.stubEnv(key, value);
    await expect(authenticateRequest(req)).rejects.toThrow();
    expect(lookup).not.toHaveBeenCalled();
  }
);

it("requires exact identity and current owner assignment for admin access", async () => {
  const req = await signedRequest("owner");
  lookup.mockResolvedValue({ openId: "OWNER", role: "admin" });
  expect(await authenticateRequest(req)).toBeNull();
  lookup.mockResolvedValue({ openId: "owner", role: "admin" });
  expect((await authenticateRequest(req))?.role).toBe("admin");
  vi.stubEnv("OWNER_OPEN_ID", "new-owner");
  expect((await authenticateRequest(req))?.role).toBe("user");
});
