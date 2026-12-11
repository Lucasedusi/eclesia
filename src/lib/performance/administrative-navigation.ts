import { administrativeScreen, type AdministrativeScreen } from "./administrative-routes";

const enabled = process.env.NEXT_PUBLIC_ADMIN_NAVIGATION_TIMINGS === "true";
type Part = "content" | "birthdays";
type Visit = {
  screen: AdministrativeScreen;
  name: "navigation.ready" | "entry.ready";
  start: number;
  ready: Set<Part>;
};
let pending: Visit | undefined;

function cancel() {
  pending = undefined;
  document.removeEventListener("visibilitychange", cancel);
  window.removeEventListener("pagehide", cancel);
}

export function startAdministrativeVisit(path: string, entry = false) {
  if (!enabled) return;
  cancel();
  const screen = administrativeScreen(path);
  if (!screen || document.visibilityState !== "visible" || (!entry && path === window.location.pathname)) return;
  pending = { screen, name: entry ? "entry.ready" : "navigation.ready",
    start: entry ? 0 : performance.now(), ready: new Set() };
  document.addEventListener("visibilitychange", cancel);
  window.addEventListener("pagehide", cancel);
}

export function checkAdministrativeDestination(path: string) {
  if (pending && pending.screen !== administrativeScreen(path)) cancel();
}

export function markAdministrativeContent(screen: AdministrativeScreen, part: Part) {
  const visit = pending;
  if (!enabled || !visit || visit.screen !== screen) return;
  visit.ready.add(part);
  const complete = () => visit.ready.has("content") && (screen !== "dashboard" || visit.ready.has("birthdays"));
  // Wait for both independent Dashboard boundaries and a paint opportunity.
  if (complete()) requestAnimationFrame(() => requestAnimationFrame(() => {
    if (pending !== visit || !complete()) return;
    cancel();
    const durationMs = Math.round(performance.now() - visit.start);
    if (document.visibilityState !== "visible" || administrativeScreen(window.location.pathname) !== screen ||
      !Number.isFinite(durationMs) || durationMs < 0 || durationMs > 120_000) return;
    void fetch("/api/telemetry/web-vitals", {
      method: "POST", credentials: "same-origin", redirect: "error", referrerPolicy: "no-referrer", keepalive: true,
      body: JSON.stringify({ name: visit.name, screen, durationMs }),
    }).catch(() => {});
  }));
  return () => { visit.ready.delete(part); };
}
