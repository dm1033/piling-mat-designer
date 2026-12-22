import { COOKIE_NAME, AXIOS_TIMEOUT_MS } from "@shared/const";
import { createHash } from "node:crypto";
import type { Express } from "express";
import axios from "axios";
import * as oidc from "openid-client";
import { z } from "zod";
import { getUserByOpenId, upsertUser } from "../db";
import { getSessionCookieOptions } from "./cookies";
import { authMode, readToken, sessionLifetime, signToken } from "./sdk";
import { publicOrigin } from "./origin";
import type {
  ExchangeTokenResponse,
  GetUserInfoResponse,
} from "./types/manusTypes";

const transaction = z.object({
  state: z.string().min(1),
  verifier: z.string().min(1),
  nonce: z.string().min(1),
  returnTo: z.string(),
});
type Login = z.infer<typeof transaction>;
type Identity = { openId: string; name?: string; email?: string | null };
interface IdentityProvider {
  start(login: Login, redirectUri: string): Promise<URL>;
  finish(login: Login, callback: URL, redirectUri: string): Promise<Identity>;
}

const flowCookie = "bre470_login";
const callbackPath = "/api/oauth/callback";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error("Missing " + name);
  return value;
}

async function configuredProvider(): Promise<IdentityProvider> {
  if (authMode() === "oidc") {
    const config = await oidc.discovery(
      new URL(required("OIDC_ISSUER")),
      required("OIDC_CLIENT_ID"),
      required("OIDC_CLIENT_SECRET")
    );
    return {
      async start(login, redirectUri) {
        return oidc.buildAuthorizationUrl(config, {
          redirect_uri: redirectUri,
          scope: "openid profile email",
          code_challenge: await oidc.calculatePKCECodeChallenge(login.verifier),
          code_challenge_method: "S256",
          state: login.state,
          nonce: login.nonce,
        });
      },
      async finish(login, callback) {
        const tokens = await oidc.authorizationCodeGrant(config, callback, {
          pkceCodeVerifier: login.verifier,
          expectedState: login.state,
          expectedNonce: login.nonce,
          idTokenExpected: true,
        });
        const claims = tokens.claims();
        if (!claims?.sub) throw new Error("Missing identity");
        const openId = createHash("sha256")
          .update(JSON.stringify([claims.iss, claims.sub]))
          .digest("hex");
        return {
          openId,
          name: typeof claims.name === "string" ? claims.name : undefined,
          email:
            claims.email_verified === true && typeof claims.email === "string"
              ? claims.email
              : null,
        };
      },
    };
  }
  if (authMode() !== "manus") throw new Error("Sign-in unavailable");
  const appId = required("VITE_APP_ID");
  const portal = new URL("/app-auth", required("VITE_OAUTH_PORTAL_URL"));
  const server = new URL(required("OAUTH_SERVER_URL"));
  if (portal.protocol !== "https:" || server.protocol !== "https:")
    throw new Error("HTTPS required");
  const api = axios.create({
    baseURL: server.href,
    timeout: AXIOS_TIMEOUT_MS,
    maxRedirects: 0,
  });
  return {
    async start(login, redirectUri) {
      portal.search = new URLSearchParams({
        appId,
        redirectUri,
        state: login.state,
        type: "signIn",
      }).toString();
      return portal;
    },
    async finish(_login, callback, redirectUri) {
      const { data: token } = await api.post<ExchangeTokenResponse>(
        "/webdev.v1.WebDevAuthPublicService/ExchangeToken",
        {
          clientId: appId,
          grantType: "authorization_code",
          code: callback.searchParams.get("code"),
          redirectUri,
        }
      );
      const { data: user } = await api.post<GetUserInfoResponse>(
        "/webdev.v1.WebDevAuthPublicService/GetUserInfo",
        {
          accessToken: token.accessToken,
        }
      );
      if (user.projectId && user.projectId !== appId)
        throw new Error("Wrong project");
      return user;
    },
  };
}

export function registerOAuthRoutes(app: Express) {
  app.get("/api/auth/login", async (req, res) => {
    try {
      const provider = await configuredProvider();
      const returnTo =
        typeof req.query.returnTo === "string" &&
        /^\/(?:admin(?:\/[a-z0-9/-]+)?|calculator|my-designs|account)?$/.test(
          req.query.returnTo
        )
          ? req.query.returnTo
          : "/";
      const login = {
        returnTo,
        state: oidc.randomState(),
        nonce: oidc.randomNonce(),
        verifier: oidc.randomPKCECodeVerifier(),
      };
      const url = await provider.start(login, publicOrigin() + callbackPath);
      res.cookie(flowCookie, await signToken("login", login), {
        ...getSessionCookieOptions(req),
        maxAge: 600_000,
      });
      res.redirect(302, url.href);
    } catch {
      res
        .status(503)
        .type("html")
        .send(
          '<p>Sign-in is unavailable. <a href="/calculator">Use the free calculator</a>.</p>'
        );
    }
  });

  app.get(callbackPath, async (req, res) => {
    const cookie = getSessionCookieOptions(req);
    res.clearCookie(flowCookie, cookie);
    try {
      const login = transaction.parse(
        await readToken(req, flowCookie, "login")
      );
      if (
        req.query.state !== login.state ||
        typeof req.query.code !== "string" ||
        !req.query.code
      ) {
        throw new Error("Invalid response");
      }
      const provider = await configuredProvider();
      const redirect = publicOrigin() + callbackPath;
      const callback = new URL(redirect);
      callback.search = new URL(req.originalUrl, publicOrigin()).search;
      const user = await provider.finish(login, callback, redirect);
      if (!user.openId || user.openId.length > 64)
        throw new Error("Invalid identity");
      const existing = await getUserByOpenId(user.openId);
      if (existing && existing.openId !== user.openId)
        throw new Error("Identity mismatch");
      await upsertUser({
        openId: user.openId,
        name: user.name ?? null,
        email: user.email ?? null,
        loginMethod: authMode(),
        lastSignedIn: new Date(),
        role: user.openId === process.env.OWNER_OPEN_ID ? "admin" : "user",
      });
      res.cookie(
        COOKIE_NAME,
        await signToken("session", { sub: user.openId }),
        {
          ...cookie,
          maxAge: sessionLifetime * 1000,
        }
      );
      res.redirect(303, login.returnTo);
    } catch {
      res
        .status(400)
        .send("Sign-in could not be verified. Please start again.");
    }
  });
}
