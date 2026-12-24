import { NextResponse, type NextRequest } from "next/server";
import { telemetryRoute } from "@/lib/performance/telemetry-route";
import { updateSession } from "@/lib/supabase/proxy";
import { getSafeRedirect } from "@/modules/auth/utils/safe-redirect";
import { isPublicPath } from "@/modules/auth/utils/public-path";

const PWA_PUBLIC_ASSETS = new Set([
  "/eklesias.webmanifest",
  "/financeiro.webmanifest",
  "/financeiro-sw.js",
  "/financeiro-offline.html",
]);

const PREPARATION_PATHS = [
  "/onboarding",
  "/aguardando-liberacao",
  "/acesso-indisponivel",
];

function matchesPrefix(pathname: string, prefixes: string[]) {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function redirectWithSession(url: URL, sessionResponse: NextResponse, status = 307) {
  const redirect = NextResponse.redirect(url, status);
  sessionResponse.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  ["cache-control", "expires", "pragma"].forEach((name) => {
    const value = sessionResponse.headers.get(name);
    if (value) redirect.headers.set(name, value);
  });
  return redirect;
}

function finalizeResponse(
  response: NextResponse,
  pathname: string,
  startedAt: number,
) {
  const isDigitalReceipt = pathname === "/comprovante" || pathname.startsWith("/comprovante/");
  const isVerification = pathname === "/verificar" || pathname.startsWith("/verificar/");
  const sensitiveLink = isVerification || isDigitalReceipt || pathname.startsWith("/convite/") || pathname === "/auth/callback" || pathname.startsWith("/recuperar-senha");
  response.headers.set("X-Content-Type-Options", "nosniff");
  if (
    pathname === "/financeiro" ||
    pathname.startsWith("/financeiro/") ||
    pathname === "/api/finance" ||
    pathname.startsWith("/api/finance/") ||
    sensitiveLink ||
    pathname === "/redefinir-senha" ||
    pathname === "/login"
  ) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Pragma", "no-cache");
  }
  if (isVerification) {
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Pragma", "no-cache");
  }
  response.headers.set("Referrer-Policy", sensitiveLink ? "no-referrer" : "strict-origin-when-cross-origin");
  if (sensitiveLink) response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  response.headers.set(
    "Permissions-Policy",
    /^\/eventos\/[^/]+\/check-in(?:\/|$)/.test(pathname)
      ? "camera=(self), microphone=(), geolocation=()"
      : "camera=(), microphone=(), geolocation=()",
  );
  const duration = performance.now() - startedAt;
  response.headers.set("Server-Timing", `proxy;dur=${duration.toFixed(1)}`);
  if (process.env.NODE_ENV === "development") {
    const route = telemetryRoute(pathname);
    if (route) console.info(`[performance] proxy ${route}: ${duration.toFixed(1)}ms`);
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const startedAt = performance.now();
  const pathname = request.nextUrl.pathname;
  if (pathname === "/supabase-test" && process.env.NODE_ENV !== "development") {
    return finalizeResponse(new NextResponse(null, {
      status: 404, headers: { "Cache-Control": "no-store" },
    }), pathname, startedAt);
  }
  // The provider authenticates this exact POST by signature in the Route Handler.
  if (pathname === "/api/payments/webhooks/mercado-pago" && request.method === "POST") {
    const next = NextResponse.next();
    next.headers.set("Cache-Control", "no-store");
    return finalizeResponse(next, pathname, startedAt);
  }
  // Bearer links have their own scoped validation and must not depend on a login session.
  if (pathname === "/comprovante" || pathname.startsWith("/comprovante/")) {
    return finalizeResponse(NextResponse.next(), pathname, startedAt);
  }
  if (pathname === "/api/auth/send-email" || pathname === "/api/auth/session" ||
      pathname === "/api/telemetry/web-vitals" || PWA_PUBLIC_ASSETS.has(pathname)) {
    return finalizeResponse(NextResponse.next(), pathname, startedAt);
  }
  const { response, authenticated, expired } = await updateSession(request);
  const isPublic = isPublicPath(pathname);
  const isPreparation = matchesPrefix(pathname, PREPARATION_PATHS);

  if (!authenticated && !isPublic) {
    const receiptPrint = pathname === "/api/finance/receipts/print" && request.method === "POST";
    if (receiptPrint || (expired && pathname.startsWith("/api/"))) {
      return finalizeResponse(NextResponse.json(null, {
        status: 401, headers: { "Cache-Control": "private, no-store" },
      }), pathname, startedAt);
    }
    const loginUrl = new URL("/login", request.url);
    if (expired) {
      loginUrl.searchParams.set("erro", "sessao-expirada");
      response.headers.set("Cache-Control", "private, no-store");
    }
    // A verification code must not become a login query parameter.
    if (!pathname.startsWith("/verificar/caravana/")) {
      loginUrl.searchParams.set("next", expired ? pathname : `${pathname}${request.nextUrl.search}`);
    }
    return finalizeResponse(
      redirectWithSession(loginUrl, response, request.method === "POST" ? 303 : 307),
      pathname,
      startedAt,
    );
  }

  const isAuthEntry =
    pathname === "/login" ||
    pathname === "/cadastro";

  if (authenticated && isAuthEntry) {
    const requested = getSafeRedirect(request.nextUrl.searchParams.get("next"));
    const destination =
      requested === "/financeiro" ||
      requested.startsWith("/financeiro/") ||
      requested.startsWith("/financeiro?")
        ? requested
        : "/";
    return finalizeResponse(
      redirectWithSession(new URL(destination, request.url), response),
      pathname,
      startedAt,
    );
  }

  if (!authenticated && isPreparation) {
    return finalizeResponse(
      redirectWithSession(new URL("/login", request.url), response),
      pathname,
      startedAt,
    );
  }

  return finalizeResponse(response, pathname, startedAt);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
