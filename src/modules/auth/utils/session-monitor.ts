import { LOGIN_FORM_URL } from "../constants/auth-entry";
import { WARNING_MS, type SessionWindow } from "./session-time";

const CHANNEL = "eklesias-session";
const ACTIVITY_INTERVAL = 30_000;
const INPUTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "input"];

export type SessionNotice = {
  id: string;
  seconds: number;
  absolute: boolean;
  pending: boolean;
  failed: boolean;
  proceed: () => void;
};

function openChannel() {
  return typeof BroadcastChannel === "function" ? new BroadcastChannel(CHANNEL) : null;
}

export function notifyLoginPage() {
  const channel = openChannel();
  channel?.postMessage("check");
  channel?.close();
}

export function monitorSession(render: (notice: SessionNotice | null) => void) {
  const channel = openChannel();
  const listeners = new AbortController();
  let session: SessionWindow | undefined;
  let deadline = 0;
  let timer: number | undefined;
  // Count only real input. Background requests, timers and focus never extend a login.
  let lastActivity = 0;
  let pending = false;
  let request: AbortController | undefined;
  let queuedActivity = false;
  let queuedResume = false;
  let failed = false;
  let dismissed = false;
  let stopped = false;

  function update() {
    window.clearTimeout(timer);
    if (stopped) return;
    const remaining = deadline - Date.now();
    const absolute = !!session && session.expiresAt === session.absoluteAt;
    if (remaining > WARNING_MS || (remaining > 0 && dismissed && absolute)) {
      render(null);
      timer = window.setTimeout(update, remaining - (dismissed ? 0 : WARNING_MS));
      return;
    }

    render({
      id: session?.id ?? "", seconds: Math.max(0, Math.ceil(remaining / 1000)),
      absolute, pending, failed,
      proceed() {
        if (Date.now() >= deadline) void check(false);
        else if (absolute) {
          dismissed = true;
          update();
        } else void check(true);
      },
    });
    if (remaining > 0) timer = window.setTimeout(update, Math.min(1000, remaining));
    else if (!pending && !failed) void check(false);
  }

  // A read can discover activity in another tab, but never extends the session.
  async function check(activity: boolean, resumeAccess = false) {
    if (stopped) return;
    if (pending) {
      if (activity) queuedActivity = true;
      if (resumeAccess) queuedResume = true;
      return;
    }
    pending = true;
    failed = false;
    const controller = new AbortController();
    request = controller;
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    const started = Date.now();
    if (session && deadline - started <= WARNING_MS) update();
    try {
      const version = resumeAccess ? document.querySelector<HTMLElement>("[data-admin-access]")?.dataset.adminAccess : undefined;
      const member = version ? document.querySelector<HTMLElement>("[data-active-member]")?.dataset.activeMember : undefined;
      const headers: Record<string, string> = {};
      if (member) headers["x-active-member"] = member;
      if (activity && session) headers["x-session-id"] = session.id;
      if (version) headers["x-access-version"] = version;
      const response = await fetch("/api/auth/session", {
        method: activity ? "POST" : "GET",
        headers,
        referrerPolicy: "no-referrer",
        cache: "no-store",
        signal: controller.signal,
      });
      if (stopped) return;
      if (response.status === 401) {
        stopped = true;
        const next = location.pathname.startsWith("/verificar/") ? "" : "&next=" + encodeURIComponent(location.pathname);
        window.location.replace(LOGIN_FORM_URL + "&erro=sessao-expirada" + next);
        return;
      }
      if (response.status === 409) {
        if (version && version !== document.querySelector<HTMLElement>("[data-admin-access]")?.dataset.adminAccess) return;
        if (member && member !== document.querySelector<HTMLElement>("[data-active-member]")?.dataset.activeMember) return;
        stopped = true;
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error("SESSION_UNAVAILABLE");
      const next: SessionWindow = await response.json();
      if (stopped) return;
      if (session && next.id !== session.id) {
        stopped = true;
        window.location.reload();
        return;
      }
      session = next;
      deadline = started + (next.expiresAt - next.serverNow);
      if (activity) {
        lastActivity = started;
        channel?.postMessage("check");
      }
    } catch {
      failed = true;
    } finally {
      window.clearTimeout(timeout);
      request = undefined;
      pending = false;
      if (!stopped) {
        update();
        if (queuedResume) {
          queuedResume = false;
          void check(false, true);
        } else if (queuedActivity) {
          queuedActivity = false;
          if (!failed && deadline - Date.now() > WARNING_MS) void check(true);
        }
      }
    }
  }

  function interact(event: Event) {
    if (!event.isTrusted || document.hidden || !session || stopped) return;
    const now = Date.now();
    if (now - lastActivity < ACTIVITY_INTERVAL || deadline - now <= WARNING_MS ||
        session.expiresAt === session.absoluteAt) return;
    lastActivity = now;
    void check(true);
  }

  function resume() {
    if (!document.hidden) void check(false, true);
  }

  const options = { passive: true, capture: true, signal: listeners.signal };
  for (const event of INPUTS) window.addEventListener(event, interact, options);
  for (const event of ["focus", "online", "pageshow"]) window.addEventListener(event, resume, { signal: listeners.signal });
  document.addEventListener("visibilitychange", resume, options);
  if (channel) channel.onmessage = () => { void check(false); };
  void check(false);

  return () => {
    stopped = true;
    listeners.abort();
    request?.abort();
    window.clearTimeout(timer);
    channel?.close();
  };
}
