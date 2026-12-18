import { useEffect } from "react";

export function useUserEditorTiming(name: "users.editor.ready" | "users.editor.finance.ready", startedAt: number) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_USER_EDITOR_TIMINGS !== "true" || document.visibilityState !== "visible") return;
    const durationMs = Math.round(performance.now() - startedAt);
    void fetch("/api/telemetry/web-vitals", {
      method: "POST", body: JSON.stringify({ name, durationMs }), keepalive: true, referrerPolicy: "no-referrer", redirect: "error",
    }).catch(() => {});
  }, [name, startedAt]);
}
