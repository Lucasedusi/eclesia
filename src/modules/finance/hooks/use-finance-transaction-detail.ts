"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { getFinanceTransactionAction, reviewFinanceTransactionAction } from "../actions/finance-query.actions";
import type { FinanceTransactionDetail, FinanceTransactionRow } from "../types/finance-query.types";
import { chooseDetailReview, isCurrentDetail } from "../utils/finance-detail-review";
import type { FinanceListRead } from "../utils/finance-resume-policy";

type Panel = FinanceListRead & {
  summary: FinanceTransactionRow;
  detail: FinanceTransactionDetail | null;
  loading: boolean;
  ignorePendingRoute?: boolean;
  error?: string;
};

export function useFinanceTransactionDetail(
  unit: string,
  read: FinanceListRead,
  rows: FinanceTransactionRow[],
  initial: FinanceTransactionDetail | null,
  invalidateListRead: () => void,
  routePending: boolean,
) {
  const [panel, setPanel] = useState<Panel | null>(() => {
    if (!initial) return null;
    const row = rows.find(row => row.id === initial.id);
    // The list and the URL detail are read in parallel, across a possible write.
    if (row && !isCurrentDetail(initial, row))
      return { ...read, summary: row, detail: null, loading: true };
    return { ...read, summary: initial, detail: initial, loading: false };
  });
  const [denied, setDenied] = useState("");
  const pending = useRef<Promise<void> | null>(null);
  if (panel && panel.scopeKey !== read.scopeKey) setPanel(null);

  function closeDetail() {
    setPanel(null);
    pending.current = null;
  }

  function denyAccess() {
    invalidateListRead();
    closeDetail();
    setDenied("Atualize a página ou entre novamente para verificar seu acesso.");
  }

  function openDetail(summary: FinanceTransactionRow) {
    setDenied("");
    setPanel({ ...read, summary, detail: null, loading: true, ignorePendingRoute: routePending });
  }

  function retry() {
    if (panel && !panel.loading)
      setPanel({ ...panel, ...read, loading: true, ignorePendingRoute: routePending });
  }

  // An explicit load belongs to the snapshot at click time. If a new list
  // arrives while opening, reconcile that snapshot after the load settles.
  const readId = panel?.loading ? panel.readId : read.readId;
  const row = panel && !panel.loading ? rows.find(row => row.id === panel.summary.id) : undefined;
  // A route started before opening/retrying cannot supply this opening's
  // detail, even for the same ID and revision (e.g. a replaced attachment).
  const decision = panel?.loading ? "load" : !panel || panel.readId === readId ? "skip" :
    chooseDetailReview(panel.detail, row, panel.ignorePendingRoute ? null : initial);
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
        if (!next || !isCurrentDetail(next, current.summary) || (row && !isCurrentDetail(next, row))) return fail();
        setPanel({
          scopeKey: current.scopeKey, readId, summary: next, detail: next, loading: false,
          ignorePendingRoute: current.loading && current.ignorePendingRoute,
        });
      } catch {
        if (!disposed) fail();
      }
    }
    pending.current = reconcile();
    return () => { disposed = true; };
  }, [panel, decision, delivered, unit, readId, row, invalidateListRead]);

  return {
    panel, denied, openDetail, closeDetail, retry, denyAccess,
    blocked: Boolean(panel?.detail && (panel.error || decision === "load")),
  };
}
