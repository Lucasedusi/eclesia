import { useEffect, useEffectEvent, useRef } from "react";

const dialogReturns = new WeakSet<PopStateEvent>();

function consumeDialogReturn(event: PopStateEvent) {
  dialogReturns.add(event);
  event.stopImmediatePropagation();
}

export function wasFinanceDialogReturn(event: PopStateEvent) {
  return dialogReturns.has(event);
}

// Use a single same-URL marker for all nested panels. No draft data in history.
export function useFinanceDialogBack(enabled: boolean, back: () => void) {
  const onBack = useEffectEvent(back);
  const finish = useRef<((action: () => void) => void) | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const href = location.href;
    const marker = crypto.randomUUID();
    const push = () => history.pushState({ financeEntry: marker }, "");
    let mounted = true;
    let pending: (() => void) | undefined;
    function pop(event: PopStateEvent) {
      if (location.href !== href || event.state?.financeEntry === marker) return;
      consumeDialogReturn(event);
      if (pending) {
        pending();
        return;
      }
      push();
      onBack();
    }
    // Applying filters or switching units navigates. Finish history.back first
    // so its popstate cannot undo the ensuing router.push.
    finish.current = action => {
      if (pending || location.href !== href) return;
      if (history.state?.financeEntry !== marker) return action();
      pending = action;
      history.back();
    };
    queueMicrotask(() => {
      if (!mounted || location.href !== href) return;
      push();
      window.addEventListener("popstate", pop, true);
    });
    return () => {
      mounted = false;
      finish.current = null;
      window.removeEventListener("popstate", pop, true);
      if (location.href !== href || history.state?.financeEntry !== marker) return;
      window.addEventListener(
        "popstate",
        event => { if (location.href === href) consumeDialogReturn(event); },
        { capture: true, once: true },
      );
      if (!pending) history.back();
    };
  }, [enabled]);

  return (action: () => void) => {
    if (finish.current) finish.current(action);
    else action();
  };
}

export function dismissFinanceOptions(container: HTMLElement | null) {
  const button = container?.closest(".entry-guided, .finance-mobile-surface")
    ?.querySelector<HTMLButtonElement>("[data-entry-options-close]");
  if (!button) return false;
  button.click();
  return true;
}
