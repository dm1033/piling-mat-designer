import { COOKIE_NAME } from "@shared/const";
import { parse } from "cookie";
import type { Request } from "express";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { getUserByOpenId } from "../db";
import { publicOrigin } from "./origin";

export const sessionLifetime = 8 * 60 * 60;
export const authMode = () =>
  process.env.AUTH_PROVIDER ||
  (process.env.VITE_APP_ID && process.env.OAUTH_SERVER_URL
    ? "manus"
    : "disabled");

function signingKey() {
  const key = process.env.JWT_SECRET?.trim();
  if (!key || key.length < 32) throw new Error("Session secret unavailable");
  return new TextEncoder().encode(key);
}

function audience(purpose: string) {
  const config =
    authMode() === "manus"
      ? process.env.VITE_APP_ID
      : [process.env.OIDC_ISSUER, process.env.OIDC_CLIENT_ID].join("/");
  return [authMode(), config, purpose].join(":");
}

export function signToken(purpose: "login" | "session", claims: JWTPayload) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(publicOrigin())
    .setAudience(audience(purpose))
    .setIssuedAt()
    .setExpirationTime(
      Math.floor(Date.now() / 1000) +
        (purpose === "login" ? 600 : sessionLifetime)
    )
    .sign(signingKey());
}

export async function readToken(
  req: Request,
  name: string,
  purpose: "login" | "session"
) {
  const token = parse(req.headers.cookie ?? "")[name];
  if (!token || !["manus", "oidc"].includes(authMode())) return null;
  const { payload } = await jwtVerify(token, signingKey(), {
    issuer: publicOrigin(),
    audience: audience(purpose),
    algorithms: ["HS256"],
    requiredClaims: ["exp", "iat"],
  });
  return payload;
}

export async function authenticateRequest(req: Request) {
  const session = await readToken(req, COOKIE_NAME, "session");
  if (!session?.sub) return null;
  const user = await getUserByOpenId(session.sub);
  // MySQL's default collation may be case insensitive. Match identities exactly.
  if (!user || user.openId !== session.sub) return null;
  if (user.role === "admin" && user.openId !== process.env.OWNER_OPEN_ID) {
    return { ...user, role: "user" as const };
  }
  return user;
}
