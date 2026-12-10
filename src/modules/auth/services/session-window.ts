import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { ABSOLUTE_MS, IDLE_MS, type SessionWindow } from "../utils/session-time";

export const ACTIVITY_COOKIE = "eklesias_activity";
type Claims = Record<string, unknown>;

function signingKey() {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return "";
  // Derive a separate key for this purpose and deployment environment.
  return createHmac("sha256", secret)
    .update("eklesias/session/v1/" + (process.env.VERCEL_TARGET_ENV ?? process.env.NODE_ENV))
    .digest("hex");
}

function signature(claims: Claims, purpose: string, key: string) {
  return createHmac("sha256", key)
    .update(JSON.stringify([claims.sub, claims.session_id, purpose]))
    .digest("base64url");
}

export function signActivity(claims: Claims, now: number, key = signingKey()) {
  if (!key) throw new Error("SESSION_KEY_MISSING");
  return now + "." + signature(claims, "activity:" + now, key);
}

// Only pass claims verified by auth.getClaims(). A refreshed token has a new
// iat, while amr retains the authentication time of this login.
export function sessionWindow(
  claims: Claims, cookie?: string, now = Date.now(), key = signingKey(),
): SessionWindow | null {
  if (!key || typeof claims.sub !== "string" || !claims.sub ||
      typeof claims.session_id !== "string" || !claims.session_id ||
      !Array.isArray(claims.amr) || !claims.amr.length) return null;

  const timestamps: number[] = claims.amr.map(entry => entry?.timestamp);
  if (!timestamps.every(time => Number.isSafeInteger(time) && time > 0)) return null;
  const start = Math.min(...timestamps) * 1000;
  const absoluteAt = start + ABSOLUTE_MS;
  if (start > now + 5000 || now >= absoluteAt) return null;

  let last = start;
  if (cookie) {
    const time = Number(cookie.split(".", 1)[0]);
    if (Number.isSafeInteger(time) && time > start && time <= now) {
      const expected = Buffer.from(signActivity(claims, time, key));
      const supplied = Buffer.from(cookie);
      if (expected.length === supplied.length && timingSafeEqual(expected, supplied)) last = time;
    }
  }
  const expiresAt = Math.min(absoluteAt, last + IDLE_MS);
  if (now >= expiresAt) return null;

  return { id: signature(claims, "tab", key), expiresAt, absoluteAt, serverNow: now };
}
