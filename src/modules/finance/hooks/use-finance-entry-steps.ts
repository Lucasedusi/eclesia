"use client";

import { useLayoutEffect, useState, type RefObject } from "react";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import type { EntryFormState } from "../utils/finance-entry-session";
import {
  entryStepIssue,
  type EntryIssue,
  type EntryStep,
} from "../utils/finance-entry-steps";
import { dismissFinanceOptions, useFinanceDialogBack } from "./use-finance-dialog-back";

export function useFinanceEntrySteps({
  enabled,
  desktopEntry = false,
  correction,
  form,
  state,
  catalogs,
  direction,
  locked,
  dirty,
  onClose,
  onStartEntry,
  clearError,
}: {
  enabled: boolean;
  desktopEntry?: boolean;
  correction?: "single" | "attendance";
  form: RefObject<HTMLFormElement | null>;
  state: EntryFormState;
  catalogs: FinanceEntryCatalogs;
  direction: "INCOME" | "EXPENSE";
  locked: boolean;
  dirty: boolean;
  onClose?: () => void;
  onStartEntry?: () => void;
  clearError: () => void;
}) {
  const [step, setStep] = useState<EntryStep>(correction ? 4 : 1);
  const [editing, setEditing] = useState(false);
  const [issue, setIssue] = useState<EntryIssue | null>(null);

  function show(next: EntryStep, edit = false) {
    setStep(next);
    setEditing(edit);
    setIssue(null);
    clearError();
  }
  function validate(only?: EntryIssue["step"]) {
    const error = entryStepIssue(state, catalogs, direction, only);
    if (!error) return true;
    if (correction === "attendance" &&
        ["contributor", "date", "cashboxId", "paymentMethodId"].includes(error.field)) {
      // A locked field cannot be repaired from the item's editor.
      setStep(4);
      setEditing(false);
      setIssue({ ...error, message: "Confira os dados do atendimento com a tesouraria. Um campo compartilhado está inválido e não pode ser corrigido neste item." });
      return false;
    }
    setIssue(error);
    if (correction) setEditing(true);
    setStep(error.step);
    return false;
  }
  function advance() {
    if (locked || step === 4 || !validate(step)) return;
    if (step === 1) onStartEntry?.();
    if (editing || step === 3) {
      if (validate()) show(4);
    } else show(step === 1 ? 2 : 3);
  }
  function back() {
    if (locked) return;
    if (editing) {
      if (validate()) show(4);
    } else if (step === 1 || correction) {
      if (!dirty || window.confirm("Descartar as alterações deste lançamento?")) onClose?.();
    } else show(step === 4 ? 3 : step === 3 ? 2 : 1);
  }
  useFinanceDialogBack(enabled, () => {
    if (dismissFinanceOptions(form.current)) return;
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
    if ((enabled || desktopEntry) && issue && root) {
      if (step === 4) {
        root.querySelector<HTMLElement>("[data-correction-alert]")?.focus();
        return;
      }
      const group = root.querySelector<HTMLElement>(`[data-entry-field="${issue.field}"]`);
      const input =
        group?.querySelector<HTMLElement>("[data-person-search]") ??
        group?.querySelector<HTMLElement>("select, input:not([type=hidden])");
      if (!input || input.matches(":disabled")) {
        group?.querySelector<HTMLElement>('[role="alert"]')?.scrollIntoView({ block: "center" });
        return;
      }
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
  }, [enabled, desktopEntry, form, issue, step]);

  return {
    step,
    correction,
    editing,
    issue,
    validate,
    advance,
    back,
    edit: (next: EntryIssue["step"]) => {
      if (!locked && !(correction === "attendance" && next === 1)) show(next, true);
    },
    restart: () => show(1),
    clearIssue: () => setIssue(null),
  };
}
