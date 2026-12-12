"use client";

import { ArrowDownLeft, ArrowUpRight, Ban, Ellipsis, Pencil } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import type { FinanceTransactionDetail, FinanceTransactionRow } from "../types/finance-query.types";
import { formatMoney } from "../utils/finance-money";
import { financeTransactionStatusLabel } from "../utils/finance-transaction-status";
import styles from "./finance-transaction-detail-body.module.css";

export function DetailOptions({ onCorrect, onCancel, onCancelAttendance }: {
  onCorrect?: () => void;
  onCancel?: () => void;
  onCancelAttendance?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  if (!onCorrect && !onCancel && !onCancelAttendance) return null;
  return (
    <div className={styles.options} ref={root} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={event => {
      if (open && event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <button className={styles.trigger} type="button" aria-label="Opções do lançamento"
        ref={trigger} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Ellipsis size={22} aria-hidden="true" />
      </button>
      <div id={id} hidden={!open} className={styles.popover}>
        {onCorrect && <button type="button" className={styles.correct} onClick={onCorrect}><Pencil size={17} aria-hidden="true" />Corrigir lançamento</button>}
        {onCancel && <button type="button" onClick={onCancel}><Ban size={17} aria-hidden="true" />Cancelar lançamento</button>}
        {onCancelAttendance && <button type="button" onClick={onCancelAttendance}><Ban size={17} aria-hidden="true" />Cancelar atendimento</button>}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className={styles.field}><dt>{label}</dt><dd>{children}</dd></div>;
}

export function TransactionDetailBody({ summary, transaction, catalogs, error, onRetry }: {
  summary: FinanceTransactionRow;
  transaction: FinanceTransactionDetail | null;
  catalogs: FinanceEntryCatalogs;
  error?: string;
  onRetry?: () => void;
}) {
  const income = summary.direction === "INCOME";
  const Icon = income ? ArrowDownLeft : ArrowUpRight;
  const placeholder = <span className={styles.placeholder} aria-hidden="true" />;
  return (
    <>
      <div className={styles.hero} data-expense={!income || undefined}>
        <span className={styles.direction}><Icon size={22} aria-hidden="true" />{income ? "Entrada" : "Saída"}</span>
        <strong className={styles.amount}>{formatMoney(summary.amountCents)}</strong>
        <h3>{summary.categoryName || "Lançamento"}</h3>
        <span className={styles.status} data-confirmed={summary.status === "CONFIRMED"}>{financeTransactionStatusLabel(summary.status)}</span>
      </div>
      {error ? <div className={styles.retry}><p role="alert">{error}</p>
        <Button variant="outline" onClick={onRetry}>Tentar novamente</Button></div> : (
        <div className={styles.sections} aria-busy={!transaction}>
          {!transaction && <span role="status" aria-label="Carregando detalhes" className="sr-only">Carregando detalhes</span>}
          <section>
            <h3>Movimentação</h3>
            <dl>
              <Field label="Data da movimentação">{summary.date.split("-").reverse().join("/")}</Field>
              <Field label={income ? "Recebido de" : "Pago a"}>{transaction ? <>
                {transaction.personName || transaction.beneficiaryName || (income ? "Contribuição coletiva" : "Não informado")}
                {transaction.contributorKind === "CONGREGATION" && <small>Congregação</small>}
                {transaction.contributorKind === "ORGANIZATION" && <small>Empresa, instituição ou outros</small>}
              </> : placeholder}</Field>
              <Field label="Caixa ou conta">{transaction ? catalogs.cashboxes.find(box => box.id === transaction.cashboxId)?.name || "Caixa indisponível" : placeholder}</Field>
              <Field label="Forma de pagamento">{transaction ? catalogs.paymentMethods.find(method => method.id === transaction.paymentMethodId)?.name || "Forma indisponível" : placeholder}</Field>
            </dl>
          </section>
          <section>
            <h3>Classificação</h3>
            <dl>
              <Field label="Mês de referência">{transaction ? transaction.referenceMonth.split("-").reverse().join("/") : placeholder}</Field>
              <Field label="Departamento">{transaction ? transaction.departmentName || "Não informado" : placeholder}</Field>
              {transaction?.classificationName && <Field label="Classificação no lançamento">{transaction.classificationName}</Field>}
            </dl>
          </section>
          {transaction && (transaction.description || transaction.notes || transaction.documentNumber || transaction.paymentReference) && (
            <section>
              <h3>Informações complementares</h3>
              <dl>
                {transaction.description && <div className={styles.prose}><dt>Descrição</dt><dd>{transaction.description}</dd></div>}
                {transaction.notes && <div className={styles.prose}><dt>Observações</dt><dd>{transaction.notes}</dd></div>}
                {transaction.documentNumber && <Field label="Documento">{transaction.documentNumber}</Field>}
                {transaction.paymentReference && <Field label="Referência do pagamento">{transaction.paymentReference}</Field>}
              </dl>
            </section>
          )}
        </div>
      )}
    </>
  );
}
