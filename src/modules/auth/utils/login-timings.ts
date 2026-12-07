const enabled = process.env.NEXT_PUBLIC_LOGIN_TIMINGS === "true";
const submissionKey = "eklesias:login-submitted-at";
let formStartedAt: number | undefined;

function report(name: "login.form.ready" | "login.dashboard.ready", duration: number) {
  const durationMs = Math.round(duration);
  if (document.visibilityState !== "visible" || !Number.isFinite(durationMs) || durationMs < 0 || durationMs > 120_000) return;
  void fetch("/api/telemetry/web-vitals", {
    method: "POST", body: JSON.stringify({ name, durationMs }), keepalive: true,
    credentials: "same-origin", referrerPolicy: "no-referrer",
  }).catch(() => {});
}

export function trackLoginNavigation(pathname: string, startedAt: number, fromPathname?: string) {
  if (!enabled) return;
  formStartedAt = pathname === "/login" ? startedAt : undefined;
  if (pathname !== "/" || (fromPathname !== undefined && fromPathname !== "/login")) clearLoginSubmission();
}

export function reportLoginFormReady() {
  if (!enabled || formStartedAt === undefined) return;
  report("login.form.ready", performance.now() - formStartedAt);
  formStartedAt = undefined;
}

export function startLoginSubmission() {
  if (!enabled) return;
  // A redirect can load a new document. Only the timestamp needs to survive.
  try {
    sessionStorage.setItem(submissionKey, String(performance.timeOrigin + performance.now()));
  } catch { /* Login also works when browser storage is disabled. */ }
}

export function clearLoginSubmission() {
  if (!enabled) return;
  try { sessionStorage.removeItem(submissionKey); } catch { /* Storage is optional. */ }
}

export function reportLoginDashboardReady() {
  if (!enabled) return;
  try {
    const startedAt = sessionStorage.getItem(submissionKey);
    if (startedAt === null) return;
    sessionStorage.removeItem(submissionKey);
    report("login.dashboard.ready", performance.timeOrigin + performance.now() - Number(startedAt));
  } catch { /* Storage can be unavailable in private browsing. */ }
}
