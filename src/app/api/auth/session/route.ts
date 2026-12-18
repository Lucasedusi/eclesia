import { NextResponse, type NextRequest } from "next/server";
import { checkAccessVersion } from "@/modules/auth/services/access-context.service";
import { createClient } from "@/lib/supabase/server";
import { ACTIVITY_COOKIE, sessionWindow, signActivity } from "@/modules/auth/services/session-window";
import { IDLE_MS, type SessionWindow } from "@/modules/auth/utils/session-time";

function reply(status: number, session?: SessionWindow) {
  return NextResponse.json(session ?? null, {
    status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

async function check(request: NextRequest, activity: boolean) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error?.status === 0 || (error?.status ?? 0) >= 500 || error?.status === 429) return reply(503);
  if (error || !data?.claims) return reply(401);

  const session = sessionWindow(data.claims, request.cookies.get(ACTIVITY_COOKIE)?.value);
  if (!session) return reply(401);
  if (!activity) {
    const version = request.headers.get("x-access-version");
    if (version) {
      const matches = await checkAccessVersion(supabase, version, request.headers.get("x-active-member"));
      if (matches === null) return reply(503);
      if (!matches) return reply(409);
    }
    return reply(200, session);
  }
  if (request.headers.get("x-session-id") !== session.id) return reply(409);

  const now = session.serverNow;
  const response = reply(200, { ...session, expiresAt: Math.min(now + IDLE_MS, session.absoluteAt) });
  response.cookies.set(ACTIVITY_COOKIE, signActivity(data.claims, now), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: Math.ceil((session.absoluteAt - now) / 1000),
  });
  return response;
}

export function GET(request: NextRequest) {
  return check(request, false);
}

export function POST(request: NextRequest) {
  const url = new URL(request.url);
  const origin = url.protocol + "//" + (request.headers.get("host") || url.host);
  const site = request.headers.get("sec-fetch-site");
  if (request.headers.get("origin") !== origin || (site && site !== "same-origin")) return reply(403);
  return check(request, true);
}
