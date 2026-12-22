import { randomBytes } from "node:crypto";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createApp, pageStatus } from "./_core/http";
import { publicOrigin } from "./_core/origin";
import { readToken, signToken } from "./_core/sdk";

vi.stubEnv("TRUST_PROXY", "1");
const server = createServer(createApp());
beforeAll(async () => {
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
});
afterAll(() => {
  server.close();
});
afterEach(() => vi.unstubAllEnvs());

function get(host: string, path: string, proto = "https") {
  return new Promise<{
    code: number | undefined;
    location?: string;
    body: string;
  }>((resolve, reject) => {
    const req = request(
      {
        hostname: "127.0.0.1",
        port: (server.address() as AddressInfo).port,
        path,
        headers: { host, "x-forwarded-proto": proto },
      },
      res => {
        let body = "";
        res.on("data", d => (body += d));
        res.on("end", () =>
          resolve({
            code: res.statusCode,
            location: res.headers.location,
            body,
          })
        );
      }
    );
    req.on("error", reject);
    req.end();
  });
}

describe("hosting", () => {
  const apex = "bre470pilingmatdesign.com";
  const www = "www." + apex;
  const suffix =
    "/calculator?utm_source=temporaryworksconsulting&utm_medium=referral&utm_campaign=bre470design";
  it("preserves referral parameters across the canonical redirect", async () => {
    for (const [host, protocol] of [
      [apex, "http"],
      [apex, "https"],
      [www, "http"],
    ]) {
      expect(await get(host, suffix, protocol)).toMatchObject({
        code: 301,
        location: "https://" + www + suffix,
      });
    }
    expect(await get(www, "/healthz")).toMatchObject({
      code: 200,
      body: '{"ok":true}',
    });
  });
  it("keeps API and UI failures distinct", async () => {
    expect((await get(www, "/api/not-a-route")).code).toBe(404);
    expect(pageStatus("/calculator")).toBe(200);
    expect(pageStatus("/missing")).toBe(404);
  });
  it("rejects untrusted return addresses", () => {
    vi.stubEnv("PUBLIC_ORIGIN", "http://external.example");
    expect(publicOrigin).toThrow();
    vi.stubEnv("PUBLIC_ORIGIN", "https://external.example/path");
    expect(publicOrigin).toThrow();
  });
  it("does not require Manus to serve the public site", async () => {
    vi.stubEnv("AUTH_PROVIDER", "disabled");
    expect((await get(www, "/api/auth/login")).code).toBe(503);
    expect(
      (await get(www, "/api/oauth/callback?state=bogus&code=x")).code
    ).toBe(400);
  });
  it("binds login transactions and sessions to different purposes and providers", async () => {
    vi.stubEnv("JWT_SECRET", randomBytes(32).toString("hex"));
    vi.stubEnv("AUTH_PROVIDER", "oidc");
    const token = await signToken("session", { sub: "alice" });
    const req = { headers: { cookie: "session=" + token } } as any;
    expect((await readToken(req, "session", "session"))?.sub).toBe("alice");
    await expect(readToken(req, "session", "login")).rejects.toThrow();
    vi.stubEnv("AUTH_PROVIDER", "manus");
    await expect(readToken(req, "session", "session")).rejects.toThrow();
    vi.stubEnv("JWT_SECRET", "");
    expect(() => signToken("session", { sub: "bob" })).toThrow();
  });
});
