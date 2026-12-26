"use client";
import { FinanceReceiptPrintControls } from "./finance-receipt-print-controls";
import { useFinanceReceiptPrint } from "../hooks/use-finance-receipt-print";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { FileDown, FileText, Pencil, Printer } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import type { FinanceTransactionDetail, FinanceTransactionRow } from "../types/finance-query.types";
import { formatMoney } from "../utils/finance-money";
import { financeLocation } from "../utils/finance-navigation";
import { getFinanceDocumentUrlAction } from "../actions/finance-document.actions";
import { createFinanceDigitalReceiptLinkAction } from "../actions/finance-digital-receipt.actions";
import { SHAREABLE_RECEIPT_STATUSES } from "../utils/finance-digital-receipt";
import type { DigitalReceiptLink } from "../types/finance-digital-receipt.types";
import { FinanceDigitalReceiptDialog } from "./finance-digital-receipt-dialog";
import { ReceiptActions } from "./finance-digital-receipt.styles";
import { useFinanceDesktop } from "../hooks/use-finance-desktop";
import { DetailOptions, TransactionDetailBody } from "./finance-transaction-detail-body";

export type DetailActions = {
  correct?: () => void;
  cancel?: (chooseScope: boolean) => void;
  cancelAttendance?: () => void;
};

const historyActions = { CREATED: "Lançado", UPDATED: "Alterado", CANCELLED: "Cancelado" };

export function FinanceTransactionDetails({
  transaction: t,
  canIssueReceipts,
  summary,
  loadError,
  blocked = false,
  onRetry,
  onAccessDenied,
  catalogs,
  unit,
  month,
  onClose,
  actions,
}: {
  transaction: FinanceTransactionDetail | null;
  canIssueReceipts: boolean;
  summary: FinanceTransactionRow;
  loadError?: string;
  blocked?: boolean;
  onRetry?: () => void;
  onAccessDenied: () => void;
  catalogs: FinanceEntryCatalogs;
  unit: string;
  month: string;
  onClose: () => void;
  actions?: DetailActions;
}) {
  const desktop = useFinanceDesktop();
  const [error, setError] = useState("");
  const [openingDocument, setOpeningDocument] = useState<string | null>(null);
  const [preparingReceipt, setPreparingReceipt] = useState<string | null>(null);
  const [digital, setDigital] = useState<{ link: DigitalReceiptLink; number: string } | null>(null);
  const receiptScope = JSON.stringify([
    unit, month, canIssueReceipts, blocked, t?.id, t?.status, t?.revision, t?.attendanceRevision,
    t?.receipts.map(r => [r.id, r.revision, r.status]),
  ]);
  const printer = useFinanceReceiptPrint(unit, canIssueReceipts && !digital ? receiptScope : "disabled");
  const artifactScope = JSON.stringify([receiptScope, t?.documents.map(d => d.id)]);
  const [previousScope, setPreviousScope] = useState(artifactScope);
  const operations = useRef<{ active: boolean; popup: Window | null } | null>(null);
  const body = useRef<HTMLDivElement>(null);
  if (previousScope !== artifactScope) {
    setPreviousScope(artifactScope);
    setError("");
    setDigital(null);
    setPreparingReceipt(null);
    setOpeningDocument(null);
  }
  useLayoutEffect(() => {
    const scope: { active: boolean; popup: Window | null } = { active: true, popup: null };
    operations.current = scope;
    if (document.activeElement === document.body)
      body.current?.closest<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true });
    return () => {
      scope.active = false;
      scope.popup?.close();
    };
  }, [artifactScope]);
  useLayoutEffect(() => {
    if (printer.state.failure === "access") onAccessDenied();
  }, [printer.state.failure, onAccessDenied]);
  function handleFailure(failure: { code: string; message: string }) {
    if (failure.code === "FORBIDDEN") {
      printer.reset();
      onAccessDenied();
    } else setError(failure.message);
  }
  const printing = printer.state.phase === "preparing" || printer.state.phase === "dispatching";
  function runAction(action?: () => void) {
    if (action) {
      onClose();
      action();
    }
  }
  if (digital) return <FinanceDigitalReceiptDialog link={digital.link} number={digital.number} attendance={Boolean(t?.attendanceId)} onClose={() => setDigital(null)} />;
  return (
    <Modal
      title="Detalhes do lançamento"
      className="finance-drawer finance-transaction-details"
      onClose={onClose}
      headerActions={actions && (
        <DetailOptions
          onCorrect={desktop && actions.correct ? () => runAction(actions.correct) : undefined}
          onCancel={actions.cancel && (() => runAction(() => actions.cancel?.(!desktop)))}
          onCancelAttendance={desktop && actions.cancelAttendance ? () => runAction(actions.cancelAttendance) : undefined}
        />
      )}
      footer={!desktop && actions?.correct && (
        <div className="finance-detail-actions">
          <Button variant="primary" onClick={() => runAction(actions.correct)}>
            <Pencil size={16} aria-hidden="true" />Corrigir lançamento
          </Button>
        </div>
      )}
    >
      <div className="stack" ref={body}>
        {error && <div role="alert">{error}</div>}
        {t && loadError && <div className="row spread">
          <span role="alert">{loadError}</span>
          <Button size="sm" variant="outline" onClick={onRetry}>Tentar novamente</Button>
        </div>}
        <TransactionDetailBody summary={summary} transaction={t} catalogs={catalogs} error={t ? undefined : loadError} onRetry={onRetry} />
        {t && <>
          {t.attendanceId && (
            <p className="notice">
              Este item faz parte de um atendimento. O comprovante reúne todas as
              contribuições da pessoa.
            </p>
          )}
          {(desktop || t.receipts.length > 0) && <section className="stack">
            <h3>Comprovantes</h3>
            {t.receipts.length === 0 ? (
              <p className="muted">Sem comprovante emitido.</p>
            ) : (
              t.receipts.map((r) => (
                <ReceiptActions key={r.id}>
                  {canIssueReceipts && printer.platform !== "ios-legacy" ? (
                    <FinanceReceiptPrintControls printer={printer} receiptId={r.id} disabled={blocked || preparingReceipt !== null}
                      status={r.status === "SUPERSEDED" ? "Substituído" : r.status === "CANCELLED" ? "Cancelado" : undefined} />
                  ) : <Link
                    className="finance-secondary-link"
                    aria-disabled={blocked}
                    onClick={event => { if (blocked) event.preventDefault(); }}
                    target="_blank"
                    rel="noopener"
                    href={financeLocation(
                      `/financeiro/comprovantes/${r.id}`,
                      unit,
                      month,
                    )}
                  >
                    <Printer size={17} aria-hidden="true" />
                    {canIssueReceipts ? "Imprimir comprovante" : "Consultar comprovante"}
                    {(r.status === "SUPERSEDED" || r.status === "CANCELLED") && (
                      <span className="muted">
                        {" "}
                        · {r.status === "SUPERSEDED" ? "Substituído" : "Cancelado"}
                      </span>
                    )}
                  </Link>}
                  {canIssueReceipts && t.status === "CONFIRMED" && SHAREABLE_RECEIPT_STATUSES.includes(r.status) && <Button className="finance-secondary-link" variant="outline" size="sm" aria-busy={preparingReceipt === r.id} loading={preparingReceipt === r.id} disabled={blocked || printing || preparingReceipt !== null} onClick={async () => {
                    const request = operations.current;
                    if (!request?.active) return;
                    printer.reset();
                    setPreparingReceipt(r.id);
                    setError("");
                    try {
                      const result = await createFinanceDigitalReceiptLinkAction(unit, r.id);
                      if (!request.active) return;
                      if (result.ok) setDigital({ link: result.data, number: r.number });
                      else handleFailure(result);
                    } catch {
                      if (request.active) setError("Não foi possível preparar o comprovante digital. Tente novamente.");
                    } finally { if (request.active) setPreparingReceipt(null); }
                  }}>{preparingReceipt !== r.id && <FileText size={16} aria-hidden="true" />}Comprovante digital</Button>}
                </ReceiptActions>
              ))
            )}
          </section>}
          {t.documents.length > 0 && (
            <section className="stack">
              <h3>Anexos</h3>
              {t.documents.map((d) => (
                <Button
                  key={d.id}
                  variant="outline"
                  loading={openingDocument === d.id}
                  disabled={blocked || openingDocument !== null}
                  onClick={async () => {
                    const request = operations.current;
                    if (!request?.active) return;
                    setOpeningDocument(d.id);
                    const popup = window.open("about:blank", "_blank");
                    request.popup = popup;
                    if (popup) popup.opener = null;
                    try {
                      const result = await getFinanceDocumentUrlAction(
                        unit,
                        d.id,
                      );
                      if (!request.active) return;
                      if (!result.ok) {
                        popup?.close();
                        handleFailure(result);
                        return;
                      }
                      if (popup) popup.location.href = result.data.url;
                      else {
                        const a = document.createElement("a");
                        a.href = result.data.url;
                        a.download = d.name;
                        a.click();
                      }
                    } catch {
                      popup?.close();
                      if (request.active) setError("Não foi possível abrir o anexo.");
                    } finally {
                      if (request.active) {
                        request.popup = null;
                        setOpeningDocument(null);
                      }
                    }
                  }}
                >
                  <FileDown size={15} />
                  {d.name}
                </Button>
              ))}
            </section>
          )}
          <details className="finance-transaction-history">
            <summary>Histórico de alterações <span className="muted">{desktop && `Revisão ${t.revision} · `}{t.history.length} registro{t.history.length !== 1 ? "s" : ""}</span></summary>
            <div className="stack">
            {t.history.map((h) => (
              <div className="card" key={h.revision}>
                <strong>{historyActions[h.action]}{h.actorName ? ` por ${h.actorName}` : " · Responsável não identificado"}</strong>
                {h.reason && <p>{h.reason}</p>}
                {h.beforeAmountCents !== null && h.afterAmountCents !== null && h.beforeAmountCents !== h.afterAmountCents && (
                  <p className="muted">
                    {formatMoney(h.beforeAmountCents)} →{" "}
                    {formatMoney(h.afterAmountCents)}
                  </p>
                )}
                <span className="muted">
                  Revisão {h.revision} · {new Date(h.createdAt).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </span>
              </div>
            ))}
            </div>
          </details>
        </>}
      </div>
    </Modal>
  );
}
