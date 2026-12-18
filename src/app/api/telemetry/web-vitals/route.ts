import { administrativeRoutes } from "@/lib/performance/administrative-routes";
import { telemetryRoute } from "@/lib/performance/telemetry-route";
import { PublicRequestBodyError, readBoundedBody } from "@/lib/request-body";
import { NextResponse } from "next/server";

const ALLOWED_METRICS = new Set(["LCP", "INP", "CLS", "TTFB", "FCP", "FID"]);
const ALLOWED_RATINGS = new Set(["good", "needs-improvement", "poor"]);

export async function POST(request: Request) {
  let value: Record<string, unknown>;
  try {
    const raw = await readBoundedBody(request, 4096);
    value = JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
  } catch (error) {
    if (error instanceof PublicRequestBodyError && error.status === 413) {
      return NextResponse.json({ error: "Payload inválido." }, { status: 413 });
    }
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  if (value?.name === "navigation.ready" || value?.name === "entry.ready") {
    if (process.env.VERCEL_TARGET_ENV !== "staging") return new NextResponse(null, { status: 204 });
    const { screen, durationMs } = value;
    if (!Object.values(administrativeRoutes).some(key => key === screen) ||
        typeof durationMs !== "number" || !Number.isInteger(durationMs) || durationMs < 0 || durationMs > 120_000) {
      return NextResponse.json({ error: "Métrica inválida." }, { status: 400 });
    }
    console.info("[navigation-performance]", { operation: value.name, screen, durationMs });
    return new NextResponse(null, { status: 204 });
  }

  const loginTiming = value?.name === "login.form.ready" || value?.name === "login.dashboard.ready";
  const userTiming = value?.name === "users.editor.ready" || value?.name === "users.editor.finance.ready";
  if (loginTiming || userTiming || value?.name === "organization.regions.ready" || value?.name === "organization.congregation.edit.ready") {
    if (process.env.VERCEL_TARGET_ENV !== "staging") return new NextResponse(null, { status: 204 });
    const durationMs = value.durationMs;
    if (typeof durationMs !== "number" || !Number.isInteger(durationMs) || durationMs < 0 || durationMs > 120_000) {
      return NextResponse.json({ error: "Métrica inválida." }, { status: 400 });
    }
    const label = userTiming ? "[users-performance]" : loginTiming ? "[login-performance]" : "[organization-performance]";
    console.info(label, { operation: value.name, durationMs });
    return new NextResponse(null, { status: 204 });
  }

  const route = typeof value?.route === "string" ? telemetryRoute(value.route) : null;
  if (
    !route || typeof value.name !== "string" || !ALLOWED_METRICS.has(value.name) ||
    typeof value.rating !== "string" || !ALLOWED_RATINGS.has(value.rating) ||
    typeof value.value !== "number" ||
    !Number.isFinite(value.value)
  ) {
    return NextResponse.json({ error: "Métrica inválida." }, { status: 400 });
  }

  console.info("[web-vitals]", {
    name: value.name,
    value: Number(value.value.toFixed(3)),
    delta: typeof value.delta === "number" && Number.isFinite(value.delta) ? Number(value.delta.toFixed(3)) : undefined,
    rating: value.rating,
    navigationType: ["navigate", "reload", "back-forward", "back-forward-cache", "prerender", "restore"]
      .find(type => type === value.navigationType),
    route,
    entryKind: ["first-entry", "same-route", "internal-navigation"].find(kind => kind === value.entryKind),
  });

  return new NextResponse(null, { status: 204 });
}
