const enabled = process.env.NEXT_PUBLIC_ORGANIZATION_TIMINGS === "true";
let regionListStartedAt: number | undefined;

export function startRegionListTiming() {
  if (enabled) regionListStartedAt = performance.now();
}

function report(name: "organization.regions.ready" | "organization.congregation.edit.ready", startedAt: number) {
  if (!enabled || document.visibilityState !== "visible") return;
  const durationMs = Math.round(performance.now() - startedAt);
  const body = JSON.stringify({ name, durationMs });
  void fetch("/api/telemetry/web-vitals", { method: "POST", body, keepalive: true, referrerPolicy: "no-referrer", redirect: "error" }).catch(() => {});
}

export function reportRegionListReady() {
  if (regionListStartedAt === undefined) return;
  report("organization.regions.ready", regionListStartedAt);
  regionListStartedAt = undefined;
}

export function reportCongregationEditReady(startedAt: number) {
  report("organization.congregation.edit.ready", startedAt);
}
