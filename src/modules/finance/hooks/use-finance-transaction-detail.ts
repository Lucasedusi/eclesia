"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { getFinanceTransactionAction, reviewFinanceTransactionAction } from "../actions/finance-query.actions";
import type { FinanceTransactionDetail, FinanceTransactionRow } from "../types/finance-query.types";
import { chooseDetailReview } from "../utils/finance-detail-review";
import type { FinanceListRead } from "../utils/finance-resume-policy";

type Panel = FinanceListRead & {
  summary: FinanceTransactionRow;
  detail: FinanceTransactionDetail | null;
  loading: boolean;
  error?: string;
};

export function useFinanceTransactionDetail(
  unit: string,
  read: FinanceListRead,
  rows: FinanceTransactionRow[],
  initial: FinanceTransactionDetail | null,
  invalidateListRead: () => void,
) {
  const [panel, setPanel] = useState<Panel | null>(() =>
    initial ? { ...read, summary: initial, detail: initial, loading: false } : null);
  const [denied, setDenied] = useState("");
  const pending = useRef<Promise<void> | null>(null);
  if (panel && panel.scopeKey !== read.scopeKey) setPanel(null);

  function closeDetail() {
    setPanel(null);
    pending.current = null;
  }

  function openDetail(summary: FinanceTransactionRow) {
    setDenied("");
    setPanel({ ...read, summary, detail: null, loading: true });
  }

  function retry() {
    if (panel && !panel.loading) setPanel({ ...panel, ...read, loading: true });
  }

  // An explicit load belongs to the snapshot at click time. If a new list
  // arrives while opening, reconcile that snapshot after the load settles.
  const readId = panel?.loading ? panel.readId : read.readId;
  const decision = panel?.loading ? "load" : !panel || panel.readId === readId ? "skip" :
    chooseDetailReview(panel.detail, rows.find(row => row.id === panel.summary.id), initial);
  const delivered = decision === "apply" ? initial : null;

  useLayoutEffect(() => {
    if (!panel || decision === "skip") return;
    let disposed = false;
    const current = panel;
    const id = current.summary.id;

    async function reconcile() {
      // Coalesce multiple list commits during one check. Only the latest
      // surviving effect may issue another request or replace this panel.
      await pending.current;
      if (disposed) return;
      const fail = (message?: string) => {
        invalidateListRead();
        const error = current.detail ? "Não foi possível atualizar este lançamento." :
          message ?? "Não foi possível abrir o lançamento. Toque novamente para tentar.";
        setPanel({ ...current, readId, loading: false, error });
      };
      try {
        let next = delivered;
        if (!next) {
          const result = decision === "check" && current.detail?.reviewKey
            ? await reviewFinanceTransactionAction(unit, id, current.detail.reviewKey)
            : await getFinanceTransactionAction(unit, id);
          if (disposed) return;
          if (!result.ok) {
            if (result.code === "FORBIDDEN") {
              invalidateListRead();
              setPanel(null);
              setDenied(result.message);
            } else fail(result.message);
            return;
          }
          const data = result.data;
          next = "kind" in data ? (data.kind === "updated" ? data.detail : current.detail) : data;
        }
        if (!next || next.id !== id) return fail();
        setPanel({ scopeKey: current.scopeKey, readId, summary: next, detail: next, loading: false });
      } catch {
        if (!disposed) fail();
      }
    }
    pending.current = reconcile();
    return () => { disposed = true; };
  }, [panel, decision, delivered, unit, readId, invalidateListRead]);

  return {
    panel, denied, openDetail, closeDetail, retry,
    blocked: Boolean(panel?.detail && (panel.error || decision === "load")),
  };
}
