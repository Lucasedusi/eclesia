import { authFetch } from "./auth-fetch";
import { ACTIVITY_COOKIE, sessionWindow } from "@/modules/auth/services/session-window";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { fetch: authFetch },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headersToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headersToSet).forEach(([name, value]) => {
            response.headers.set(name, value);
          });
        },
      },
    },
  );

  const { data, error } = await supabase.auth.getClaims();

  const claims = !error && data?.claims?.sub ? data.claims : null;
  const authenticated = !!claims && !!sessionWindow(claims, request.cookies.get(ACTIVITY_COOKIE)?.value);
  const expired = !!claims && !authenticated;

  // Discard this browser's credentials only. Preserve pending recovery codes.
  if (expired && request.nextUrl.pathname === "/login" && request.method === "GET") {
    const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split(".")[0];
    const base = "sb-" + project + "-auth-token";
    for (const { name } of request.cookies.getAll()) {
      if (name === base || (name.startsWith(base + ".") && /^\d+$/.test(name.slice(base.length + 1)))) {
        response.cookies.delete(name);
      }
    }
    response.cookies.delete(ACTIVITY_COOKIE);
  }
  return { response, authenticated, expired };
}
