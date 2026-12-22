// A loopback-only OpenID Connect provider for the browser rehearsal. The test
// selects the synthetic identity in place of a human signing into a provider.
// The app still makes its own discovery, code exchange and verified callback.
import { createServer } from "node:https";
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  randomUUID,
} from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { SignJWT } from "jose";
import { calculatePKCECodeChallenge } from "openid-client";

export async function localIdentity(
  tls: { key: Buffer; cert: Buffer },
  origin: string
) {
  const clientId = "fixture";
  const secret = randomUUID();
  const signingKey = createPrivateKey(tls.key);
  const pub = createPublicKey(signingKey);
  const kid = randomUUID();
  const identity = {
    customer: { sub: randomUUID(), email: "site@example.test" },
    owner: { sub: randomUUID(), email: "owner@example.test" },
  };
  let next: keyof typeof identity = "customer";
  const grants = new Map<
    string,
    { nonce: string; challenge: string; user: typeof identity.customer }
  >();
  const callback = origin + "/api/oauth/callback";
  let issuer: string;
  const server = createServer(tls, async (req, res) => {
    const url = new URL(req.url!, issuer);
    const json = (data: unknown, status = 200) => {
      res.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    if (url.pathname === "/.well-known/openid-configuration") {
      return json({
        issuer,
        authorization_endpoint: issuer + "/authorize",
        token_endpoint: issuer + "/token",
        jwks_uri: issuer + "/keys",
        response_types_supported: ["code"],
        subject_types_supported: ["public"],
        id_token_signing_alg_values_supported: ["RS256"],
        token_endpoint_auth_methods_supported: ["client_secret_post"],
        code_challenge_methods_supported: ["S256"],
      });
    }
    if (url.pathname === "/keys")
      return json({
        keys: [
          { ...pub.export({ format: "jwk" }), kid, use: "sig", alg: "RS256" },
        ],
      });
    if (url.pathname === "/authorize") {
      const p = url.searchParams;
      const state = p.get("state"),
        nonce = p.get("nonce"),
        challenge = p.get("code_challenge");
      if (
        !state ||
        !nonce ||
        !challenge ||
        p.get("code_challenge_method") !== "S256" ||
        p.get("client_id") !== clientId ||
        p.get("response_type") !== "code" ||
        p.get("redirect_uri") !== callback
      )
        return json({ error: "invalid_request" }, 400);
      const code = randomUUID();
      grants.set(code, { nonce, challenge, user: identity[next] });
      res.writeHead(302, {
        location: callback + "?" + new URLSearchParams({ code, state }),
      });
      return res.end();
    }
    if (req.method === "POST" && url.pathname === "/token") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const p = new URLSearchParams(body);
      const code = p.get("code") || "",
        grant = grants.get(code);
      grants.delete(code);
      if (
        !grant ||
        p.get("redirect_uri") !== callback ||
        p.get("client_id") !== clientId ||
        p.get("client_secret") !== secret ||
        p.get("grant_type") !== "authorization_code" ||
        (await calculatePKCECodeChallenge(p.get("code_verifier") || "")) !==
          grant.challenge
      )
        return json({ error: "invalid_grant" }, 400);
      const id_token = await new SignJWT({
        nonce: grant.nonce,
        ...grant.user,
        email_verified: true,
      })
        .setProtectedHeader({ alg: "RS256", kid })
        .setIssuer(issuer)
        .setAudience(clientId)
        .setIssuedAt()
        .setExpirationTime("2m")
        .sign(signingKey);
      return json({
        id_token,
        access_token: randomUUID(),
        token_type: "Bearer",
        expires_in: 120,
      });
    }
    json({ error: "unknown_route" }, 404);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  issuer = "https://127.0.0.1:" + (server.address() as AddressInfo).port;
  function id(key: keyof typeof identity) {
    return createHash("sha256")
      .update(JSON.stringify([issuer, identity[key].sub]))
      .digest("hex");
  }
  return {
    issuer,
    clientId,
    secret,
    id,
    loginAs(key: keyof typeof identity) {
      next = key;
    },
    close() {
      server.close();
    },
  };
}
