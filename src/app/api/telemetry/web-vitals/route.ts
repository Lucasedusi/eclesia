import { administrativeRoutes } from "@/lib/performance/administrative-routes";
import { telemetryRoute } from "@/lib/performance/telemetry-route";
import { NextResponse } from "next/server";

const ALLOWED_METRICS = new Set(["LCP", "INP", "CLS", "TTFB", "FCP", "FID"]);
const ALLOWED_RATINGS = new Set(["good", "needs-improvement", "poor"]);

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 4_096) {
    return NextResponse.json({ error: "Payload inválido." }, { status: 413 });
  }

  let value: Record<string, unknown>;
  try {
    value = JSON.parse(raw) as Record<string, unknown>;
  } catch {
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

  if (
    !value || !ALLOWED_METRICS.has(String(value.name)) ||
    !ALLOWED_RATINGS.has(String(value.rating)) ||
    typeof value.value !== "number" ||
    !Number.isFinite(value.value) ||
    typeof value.route !== "string" ||
    !value.route.startsWith("/") ||
    value.route.length > 180
  ) {
    return NextResponse.json({ error: "Métrica inválida." }, { status: 400 });
  }

  console.info("[web-vitals]", {
    id: typeof value.id === "string" ? value.id.slice(0, 120) : undefined,
    name: value.name,
    value: Number(value.value.toFixed(3)),
    delta: typeof value.delta === "number" ? Number(value.delta.toFixed(3)) : undefined,
    rating: value.rating,
    navigationType: typeof value.navigationType === "string" ? value.navigationType : undefined,
    route: telemetryRoute(value.route),
    entryKind: value.entryKind,
  });

  return new NextResponse(null, { status: 204 });
}
