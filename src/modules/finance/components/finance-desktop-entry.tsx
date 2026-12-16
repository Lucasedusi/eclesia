import { ArrowRight, Check, Printer, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import type { EntryFormState } from "../utils/finance-entry-session";
import type { FinanceTransactionDetail } from "../types/finance-query.types";
import { formatMoney } from "../utils/finance-money";
import { transactionContributor } from "../utils/finance-identification";

type Action = "CONTINUE" | "SAVE" | "PRINT";

export function desktopChanges(
  initial: FinanceTransactionDetail | undefined,
  state: EntryFormState,
  total: number,
  tithe: boolean,
) {
  if (!initial) return {};
  return {
    contributor: transactionContributor(initial).kind !== state.contributor?.kind ||
      (state.contributor?.kind === "MEMBER" && initial.memberId !== state.contributor.memberId) ||
      (state.contributor?.kind === "CONGREGATION" && initial.contributorCongregationId !== state.contributor.congregationId) ||
      (initial.personName ?? "") !== state.personLabel || (initial.beneficiaryName ?? "") !== state.beneficiaryName,
    date: state.date !== initial.date,
    referenceMonth: state.referenceMonth !== initial.referenceMonth,
    cashboxId: state.cashboxId !== initial.cashboxId,
    paymentMethodId: state.paymentMethodId !== initial.paymentMethodId,
    paymentReference: state.paymentReference !== (initial.paymentReference ?? ""),
    amount: total !== initial.amountCents,
    categoryId: state.categoryId !== initial.categoryId,
    departmentId: state.departmentId !== initial.departmentId,
    titheClassificationId: (tithe ? state.titheClassificationId : null) !== initial.titheClassificationId,
    documentNumber: state.documentNumber !== (initial.documentNumber ?? ""),
    notes: state.notes !== (initial.notes ?? ""),
    description: state.description !== (initial.description ?? ""),
    attachments: state.documentIds.length > 0,
  };
}

export function DesktopEntryReview({
  state, initial, catalogs, income, detail, total, changes,
}: {
  state: EntryFormState;
  changes: ReturnType<typeof desktopChanges>;
  initial?: FinanceTransactionDetail;
  catalogs: FinanceEntryCatalogs;
  income: boolean;
  detail: string;
  total: number;
}) {
  const category = catalogs.categories.find(item => item.id === state.categoryId);
  const department = catalogs.departments.find(item => item.id === state.departmentId);
  const classification = category?.isTithe && catalogs.classifications.find(item => item.id === state.titheClassificationId);
  const box = catalogs.cashboxes.find(item => item.id === state.cashboxId);
  const method = catalogs.paymentMethods.find(item => item.id === state.paymentMethodId);
  const differentPayment = changes.date || changes.referenceMonth || changes.cashboxId ||
    changes.paymentMethodId || changes.paymentReference;
  const differentData = changes.amount || changes.categoryId || changes.departmentId ||
    changes.titheClassificationId || changes.documentNumber || changes.notes ||
    changes.description || changes.attachments;
  const fileCount = (initial?.documents.length ?? 0) + state.documentIds.length;
  const person = state.personLabel.trim() || state.beneficiaryName ||
    (state.contributor?.kind !== "COLLECTIVE" ? "Pendente" : income ? "Contribuição coletiva" : "Sem identificação");
  const difference = initial ? total - initial.amountCents : 0;

  const marker = <small className="desk-changed"><Check size={13} aria-hidden="true" /> Alterado</small>;
  return <section className="finance-entry-review stack desk-review" aria-label="Conferência do lançamento">
    <h3>Conferir antes de confirmar</h3>
    <dl>
      <div>
        <dt>{income ? "Recebido de" : "Pago a"}</dt>
        <dd>{person}{detail && <small>{detail}</small>}{changes.contributor && marker}</dd>
      </div>
      <div>
        <dt>Data</dt>
        <dd>{state.date.split("-").reverse().join("/") || "—"}</dd>
      </div>
      <div>
        <dt>Mês de referência</dt>
        <dd>{state.referenceMonth.split("-").reverse().join("/") || "—"}</dd>
      </div>
      <div>
        <dt>Caixa ou conta</dt>
        <dd>{box?.name || "Não selecionado"}</dd>
      </div>
      <div>
        <dt>Forma de pagamento</dt>
        <dd>{method?.name || "Não selecionada"}</dd>
      </div>
      {state.paymentReference && <div>
        <dt>Referência do pagamento</dt>
        <dd>{state.paymentReference}</dd>
      </div>}
    </dl>
    {differentPayment && <div className="desk-original">{income ? "Recebimento" : "Pagamento"} {marker}</div>}
    <div className="finance-entry-review-items">
      <div className="desk-original">
        <span className="muted">{income ? "1 contribuição" : "1 item"}</span>
        {differentData && marker}
      </div>
      <div className="finance-entry-review-item-label">
        <span>{category?.name || "Item 1 sem categoria"}</span>
        {department && <small className="muted">{department.name}</small>}
        {classification && <small className="muted">Dízimo · {classification.name}</small>}
      </div>
      {state.description && <span>{state.description}</span>}
      {state.documentNumber && <span>Documento · {state.documentNumber}</span>}
      {state.notes && <span>{state.notes}</span>}
      {fileCount > 0 && <span>Anexos · {fileCount}</span>}
    </div>
    {initial && <div className="desk-comparison" role="group" aria-label="Comparação de valores">
      <span>Anterior <strong>{formatMoney(initial.amountCents)}</strong></span>
      <span>Novo <strong>{total > 0 ? formatMoney(total) : "—"}</strong></span>
      <span>Diferença <strong>{total > 0 ? (difference > 0 ? "+" : "") + formatMoney(difference) : "—"}</strong></span>
    </div>}
    <div className="finance-entry-review-total row spread">
      <span>Total do lançamento</span>
      <strong>{formatMoney(total)}</strong>
    </div>
  </section>;
}

export function DesktopEntryActions({ correction, income, active, locked, ambiguous, canPrint, save }: {
  correction: boolean;
  income: boolean;
  active: Action | "DRAFT" | null;
  locked: boolean;
  ambiguous: boolean;
  canPrint: boolean;
  save: (action: Action) => void;
}) {
  const variant = income ? "primary" : "danger";
  return <div className="desk-footer">
    <div className="finance-entry-actions">
      {ambiguous ? <Button aria-busy={Boolean(active)} loading={Boolean(active)} onClick={() => save("SAVE")}>Verificar lançamento</Button> :
        correction ? <Button variant={variant} disabled={locked} aria-busy={active === "SAVE"} loading={active === "SAVE"} onClick={() => save("SAVE")}>
          <Save size={16} aria-hidden="true" /> Salvar correção
        </Button> : <>
          <Button variant="outline" disabled={locked} aria-busy={active === "SAVE"} loading={active === "SAVE"} onClick={() => save("SAVE")}>
            <Save size={16} aria-hidden="true" /> Salvar e fechar
          </Button>
          <Button disabled={locked} variant={variant} aria-busy={active === "CONTINUE"} loading={active === "CONTINUE"}
            aria-keyshortcuts="Control+Enter Meta+Enter" title="Salvar e continuar (Ctrl ou ⌘ + Enter)"
            onClick={() => save("CONTINUE")}>
            <ArrowRight size={16} aria-hidden="true" /> Salvar e continuar
          </Button>
          {canPrint && <Button variant="outline" disabled={locked} aria-busy={active === "PRINT"} loading={active === "PRINT"}
            aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter" title="Salvar e imprimir (Ctrl ou ⌘ + Shift + Enter)"
            onClick={() => save("PRINT")}>
            <Printer size={16} aria-hidden="true" /> Salvar e imprimir
          </Button>}
        </>}
    </div>
  </div>;
}
