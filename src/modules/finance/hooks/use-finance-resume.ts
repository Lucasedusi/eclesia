"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { wasFinanceDialogReturn } from "./use-finance-dialog-back";

const signal = "eclesia:finance:invalidate";
const wake = "eclesia:finance:unlocked";
const review = "eclesia:finance:review";
let bus: BroadcastChannel | undefined;

function channel() {
  try {
    if (typeof BroadcastChannel !== "undefined") bus ??= new BroadcastChannel(signal);
    return bus;
  } catch {
    return undefined;
  }
}

// Only a wake-up signal, with no account, identifier, amount or user data.
// The sending tab already receives the revalidated Server Action response.
export function announceFinanceChange() {
  try {
    const target = channel();
    if (target) target.postMessage("refresh");
    else {
      localStorage.setItem(signal, "refresh");
      localStorage.removeItem(signal);
    }
  } catch {
    // The server has confirmed the write even if cross-tab delivery is disabled.
  }
}

export function releaseFinanceGuard() {
  window.dispatchEvent(new Event(wake));
}

export function useFinanceReview(callback: () => void) {
  const run = useEffectEvent(callback);
  useEffect(() => {
    const inspect = () => run();
    window.addEventListener(review, inspect);
    return () => window.removeEventListener(review, inspect);
  }, []);
}

export function useFinanceResume(
  refresh: () => void,
  blocked: () => boolean,
  options: { active?: boolean; workspace?: boolean } = {},
) {
  const { active = true, workspace = false } = options;
  const retryDeferred = useRef<(() => void) | null>(null);
  const resumed = useRef(false);
  const ready = useEffectEvent(() => !blocked());
  const reload = useEffectEvent(refresh);

  useEffect(() => {
    if (!active) return;
    let pending = false;
    let disposed = false;
    let timer: number | undefined;
    let observer: MutationObserver | undefined;
    const target = channel();
    const flush = () => {
      if (!pending || document.hidden || !navigator.onLine) return;
      // An adjustment or transfer may have unsaved fields even before a
      // navigation guard has been registered. Recheck when the editor closes.
      const editor = workspace && Array.from(document.querySelectorAll(
        '[role="dialog"] form, [role="dialog"] textarea, [role="dialog"] input, [data-finance-dirty="true"]',
      )).some(field => field.getClientRects().length);
      if (!ready() || editor) {
        retryDeferred.current = retry;
        if (editor && !observer) {
          observer = new MutationObserver(retry);
          observer.observe(document.body, {
            subtree: true, childList: true, attributes: true, attributeFilter: ["data-finance-dirty"],
          });
        }
        return;
      }
      pending = false;
      observer?.disconnect();
      observer = undefined;
      retryDeferred.current = null;
      reload();
      if (workspace) window.dispatchEvent(new Event(review));
    };
    function retry() {
      if (!pending) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, 120);
    }
    function request() {
      pending = true;
      retry();
    }
    function historyChange(event: PopStateEvent) {
      // Window listeners can run before the dialog consumes the same event.
      // Wait for dispatch to finish without cancelling a real pending refresh.
      window.setTimeout(() => {
        if (!disposed && !wasFinanceDialogReturn(event)) request();
      }, 0);
    }
    const show = (event: PageTransitionEvent) => { if (event.persisted) request(); };
    const visibility = () => { if (!document.hidden) request(); };
    const storage = (event: StorageEvent) => {
      if (event.key === signal && event.newValue === "refresh") request();
    };
    const message = (event: MessageEvent) => { if (event.data === "refresh") request(); };
    if (resumed.current) request();
    resumed.current = true;
    target?.addEventListener("message", message);
    window.addEventListener("storage", storage);
    window.addEventListener("online", request);
    window.addEventListener("focus", request);
    window.addEventListener("popstate", historyChange);
    window.addEventListener("pageshow", show);
    window.addEventListener(wake, retry);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      disposed = true;
      retryDeferred.current = null;
      window.clearTimeout(timer);
      observer?.disconnect();
      target?.removeEventListener("message", message);
      window.removeEventListener("storage", storage);
      window.removeEventListener("online", request);
      window.removeEventListener("focus", request);
      window.removeEventListener("popstate", historyChange);
      window.removeEventListener("pageshow", show);
      window.removeEventListener(wake, retry);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [active, workspace]);
  // A transition or download can end without a DOM mutation. Recheck only
  // this hook's queued refresh, without broadcasting or rendering a notice.
  useEffect(() => {
    if (retryDeferred.current && ready()) retryDeferred.current();
  });
}
