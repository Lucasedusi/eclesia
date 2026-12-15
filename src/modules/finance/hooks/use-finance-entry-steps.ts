"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useState, type RefObject } from "react";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import type { EntryFormState } from "../utils/finance-entry-session";
import {
  entryStepIssue,
  reusablePayment,
  type EntryIssue,
  type EntryStep,
} from "../utils/finance-entry-steps";

// One same-URL history entry for the whole dialog. Never put the draft in history.
function useEntryBack(enabled: boolean, back: () => void) {
  const onBack = useEffectEvent(back);
  useEffect(() => {
    if (!enabled) return;
    const href = location.href;
    const marker = crypto.randomUUID();
    const push = () => history.pushState({ financeEntry: marker }, "");
    let mounted = true;
    function pop(event: PopStateEvent) {
      if (location.href !== href || event.state?.financeEntry === marker) return;
      // This is local dialog navigation. Do not trigger a route resume/reload.
      event.stopImmediatePropagation();
      push();
      onBack();
    }
    // Avoid adding two entries when effects are replayed in development.
    queueMicrotask(() => {
      if (!mounted || location.href !== href) return;
      push();
      window.addEventListener("popstate", pop, true);
    });
    return () => {
      mounted = false;
      window.removeEventListener("popstate", pop, true);
      if (location.href !== href || history.state?.financeEntry !== marker) return;
      window.addEventListener(
        "popstate",
        (event) => {
          if (location.href === href) event.stopImmediatePropagation();
        },
        { capture: true, once: true },
      );
      history.back();
    };
  }, [enabled]);
}

export function useFinanceEntrySteps({
  enabled,
  form,
  state,
  catalogs,
  direction,
  locked,
  dirty,
  onClose,
  clearError,
}: {
  enabled: boolean;
  form: RefObject<HTMLFormElement | null>;
  state: EntryFormState;
  catalogs: FinanceEntryCatalogs;
  direction: "INCOME" | "EXPENSE";
  locked: boolean;
  dirty: boolean;
  onClose?: () => void;
  clearError: () => void;
}) {
  const [step, setStep] = useState<EntryStep>(1);
  const [editing, setEditing] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [issue, setIssue] = useState<EntryIssue | null>(null);
  const shortcut = enabled && step === 1 && !editing && repeat &&
    !entryStepIssue(state, catalogs, direction, 1) && reusablePayment(state, catalogs);

  function show(next: EntryStep, edit = false) {
    setStep(next);
    setEditing(edit);
    setIssue(null);
    clearError();
    setRepeat(false);
  }
  function validate(only?: EntryIssue["step"]) {
    const error = entryStepIssue(state, catalogs, direction, only);
    if (!error) return true;
    setIssue(error);
    setStep(error.step);
    return false;
  }
  function advance(reuse = false) {
    if (locked || step === 4 || !validate(step)) return;
    if (editing || step === 3) {
      if (validate()) show(4);
    } else if (step === 1) show(reuse && shortcut ? 3 : 2);
    else show(3);
  }
  function back() {
    if (locked) return;
    if (editing) {
      if (validate()) show(4);
    } else if (step === 1) {
      if (!dirty || window.confirm("Descartar as alterações deste lançamento?")) onClose?.();
    } else show(step === 4 ? 3 : step === 3 ? 2 : 1);
  }
  useEntryBack(enabled, () => {
    const popup = form.current?.querySelector<HTMLElement>(
      '[aria-expanded="true"][aria-controls], [aria-haspopup="dialog"][aria-expanded="true"]',
    );
    if (popup) {
      form.current?.querySelector<HTMLElement>("[data-entry-heading]")?.focus();
      return;
    }
    back();
  });
  useLayoutEffect(() => {
    if (!enabled) return;
    const root = form.current;
    const scroller = root?.querySelector<HTMLElement>("[data-entry-scroll]");
    if (!root || !scroller) return;
    scroller.scrollTop = 0;
    root.querySelector<HTMLElement>("[data-entry-heading]")?.focus({ preventScroll: true });
  }, [enabled, step, form]);
  useLayoutEffect(() => {
    const root = form.current;
    if (enabled && issue && root) {
      const group = root.querySelector<HTMLElement>(`[data-entry-field="${issue.field}"]`);
      const input =
        group?.querySelector<HTMLElement>("[data-person-search]") ??
        group?.querySelector<HTMLElement>("select, input:not([type=hidden])");
      if (!input) return;
      const message = group?.querySelector<HTMLElement>('[role="alert"][id]');
      const description = input.getAttribute("aria-describedby");
      const managesValidity = issue.field !== "date" && issue.field !== "referenceMonth";
      if (message) input.setAttribute("aria-describedby", message.id);
      if (managesValidity) input.setAttribute("aria-invalid", "true");
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: "center", behavior: "instant" });
      return () => {
        if (description) input.setAttribute("aria-describedby", description);
        else input.removeAttribute("aria-describedby");
        if (managesValidity) input.removeAttribute("aria-invalid");
      };
    }
  }, [enabled, form, issue]);

  return {
    step,
    editing,
    issue,
    shortcut,
    validate,
    advance,
    back,
    edit: (next: EntryIssue["step"]) => {
      if (!locked) show(next, true);
    },
    restart: () => {
      show(1);
      setRepeat(state.referenceMonth === state.date.slice(0, 7));
    },
    clearIssue: () => setIssue(null),
  };
}
