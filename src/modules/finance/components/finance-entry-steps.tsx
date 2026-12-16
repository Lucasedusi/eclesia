"use client";

import { ArrowLeft, ArrowRight, Check, Pencil, Printer, Save } from "lucide-react";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import type { EntryFormState } from "../utils/finance-entry-session";
import type { EntryIssue } from "../utils/finance-entry-steps";
import type { useFinanceEntrySteps } from "../hooks/use-finance-entry-steps";
import { formatMoney } from "../utils/finance-money";

type Steps = ReturnType<typeof useFinanceEntrySteps>;
type Direction = "INCOME" | "EXPENSE";

export function EntryField({
  name,
  issue,
  changed,
  children,
}: {
  name: EntryIssue["field"];
  issue: EntryIssue | null;
  changed?: boolean;
  children: ReactNode;
}) {
  const invalid = issue?.field === name;
  const id = useId();
  return (
    <div data-entry-field={name} data-changed={changed || undefined} className={invalid ? "entry-invalid" : undefined}>
      {children}
      {invalid && (
        <span id={id} role="alert">
          {issue.message}
        </span>
      )}
    </div>
  );
}

export function EntryProgress({ steps, direction }: { steps: Steps; direction: Direction }) {
  const income = direction === "INCOME";
  const title = [
    "Identificação",
    income ? "Recebimento" : "Pagamento",
    income ? "Dados da entrada" : "Dados da saída",
    "Conferência",
  ][steps.step - 1];
  return (
    <div className="entry-progress" aria-live="polite" aria-atomic="true">
      <div>
        <span>Etapa {steps.step} de 4</span>
        <strong>{title}</strong>
      </div>
      <div aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <i key={n} data-filled={n <= steps.step} />
        ))}
      </div>
    </div>
  );
}

export function EntryHeading({
  steps,
  direction,
  person,
}: {
  steps: Steps;
  direction: Direction;
  person: string;
}) {
  const income = direction === "INCOME";
  const questions = [
    income ? "De quem você recebeu?" : "Para quem você pagou?",
    income ? "Como você recebeu?" : "Como você pagou?",
    income ? "Qual o valor da entrada?" : "Qual o valor da saída?",
    steps.correction ? "Confira a correção" : "Confira os dados",
  ];
  return (
    <div className="entry-heading">
      <h3 data-entry-heading tabIndex={-1}>
        {questions[steps.step - 1]}
      </h3>
      {(steps.step === 2 || steps.step === 3) && (
        <span>
          {income ? "Recebido de" : "Pago a"} · {person}
        </span>
      )}
    </div>
  );
}

function SummaryGroup({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit?: () => void;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="entry-review-head">
        <h4>{title}</h4>
        {onEdit && <Button
          variant="outline"
          size="sm"
          aria-label={`Editar ${title.toLowerCase()}`}
          onClick={onEdit}
        >
          <Pencil size={15} aria-hidden="true" /> Editar
        </Button>}
      </div>
      {children}
    </section>
  );
}

function EntryPaymentSummary({
  state,
  catalogs,
}: {
  state: EntryFormState;
  catalogs: FinanceEntryCatalogs;
}) {
  return (
    <>
      <span>
        {catalogs.cashboxes.find((b) => b.id === state.cashboxId)?.name} ·{" "}
        {catalogs.paymentMethods.find((m) => m.id === state.paymentMethodId)?.name}
      </span>
      <span>
        <time dateTime={state.date}>{state.date.split("-").reverse().join("/")}</time> · Ref.{" "}
        {state.referenceMonth.split("-").reverse().join("/")}
      </span>
      {state.paymentReference && <span>Referência do pagamento · {state.paymentReference}</span>}
    </>
  );
}

export function EntryReview({
  state,
  catalogs,
  direction,
  total,
  person,
  detail,
  steps,
  locked,
  linkedDocuments = 0,
}: {
  state: EntryFormState;
  catalogs: FinanceEntryCatalogs;
  direction: Direction;
  total: number;
  person: string;
  detail: string;
  steps: Steps;
  locked: boolean;
  linkedDocuments?: number;
}) {
  const income = direction === "INCOME";
  const category = catalogs.categories.find((c) => c.id === state.categoryId);
  return (
    <fieldset disabled={locked} className="entry-check" aria-label="Conferência do lançamento">
      <div className="entry-check-total" data-expense={!income}>
        <span>{income ? "Entrada" : "Saída"}</span>
        <strong>{formatMoney(total)}</strong>
      </div>
      <SummaryGroup title="Identificação" onEdit={steps.correction === "attendance" ? undefined : () => steps.edit(1)}>
        <strong>{person}</strong>
        {detail && <span>{detail}</span>}
        {steps.correction === "attendance" && (
          <span>A identificação, a data, o caixa e a forma de pagamento pertencem ao atendimento e ficam bloqueados.</span>
        )}
        {state.contributor?.kind === "COLLECTIVE" && income && state.description && (
          <span>{state.description}</span>
        )}
      </SummaryGroup>
      <SummaryGroup title={income ? "Recebimento" : "Pagamento"} onEdit={() => steps.edit(2)}>
        <EntryPaymentSummary state={state} catalogs={catalogs} />
      </SummaryGroup>
      <SummaryGroup title={income ? "Dados da entrada" : "Dados da saída"} onEdit={() => steps.edit(3)}>
        <span>
          {category?.name} · {catalogs.departments.find((d) => d.id === state.departmentId)?.name}
        </span>
        {category?.isTithe && (
          <span>
            Classificação ·{" "}
            {catalogs.classifications.find((c) => c.id === state.titheClassificationId)?.name}
          </span>
        )}
        {state.description && !(income && state.contributor?.kind === "COLLECTIVE") && (
          <span>{state.description}</span>
        )}
        {state.documentNumber && <span>Documento · {state.documentNumber}</span>}
        {state.notes && <span>Observações · {state.notes}</span>}
        {linkedDocuments + state.documentIds.length > 0 && <span>Anexos · {linkedDocuments + state.documentIds.length}</span>}
      </SummaryGroup>
    </fieldset>
  );
}

export function EntryStepActions({
  steps,
  direction,
  busy,
  active,
  ambiguous,
  canPrint,
  reason,
  save,
}: {
  steps: Steps;
  direction: Direction;
  busy: boolean;
  active: string | null;
  ambiguous: boolean;
  canPrint: boolean;
  reason: string;
  save: (action: "SAVE" | "PRINT") => void;
}) {
  const income = direction === "INCOME";
  const lastTap = useRef<{ x: number; y: number; time: number } | null>(null);
  // Editing the reason between taps is a deliberate interaction, not a double tap.
  useLayoutEffect(() => { lastTap.current = null; }, [reason]);
  return (
    <div
      className="entry-step-actions"
      onClickCapture={(event) => {
        // A second tap on "Conferir" can land on the newly mounted save button.
        // Keep keyboard activation and deliberate taps elsewhere immediate.
        if (!event.detail) return;
        const { clientX: x, clientY: y, timeStamp: time } = event;
        const previous = lastTap.current;
        if (steps.step !== 4) {
          lastTap.current = { x, y, time };
        } else if (
          previous &&
          time - previous.time < 400 &&
          Math.hypot(x - previous.x, y - previous.y) < 30
        ) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      {ambiguous ? (
        <Button loading={busy} onClick={() => save("SAVE")}>
          Verificar lançamento
        </Button>
      ) : steps.step === 4 ? (
        <>
          <Button
            variant={income ? "primary" : "danger"}
            disabled={busy}
            loading={active === "SAVE"}
            onClick={() => save("SAVE")}
          >
            <Save size={18} aria-hidden="true" />
            {steps.correction ? "Salvar correção" : "Salvar"}
          </Button>
          {canPrint && !steps.correction && (
            <Button variant="outline" disabled={busy} loading={active === "PRINT"} onClick={() => save("PRINT")}>
              <Printer size={18} aria-hidden="true" /> Salvar e imprimir
            </Button>
          )}
        </>
      ) : (
        <div className="entry-step-row">
          {steps.step !== 1 && !steps.editing && (
            <Button variant="outline" disabled={busy} onClick={steps.back}>
              <ArrowLeft size={18} aria-hidden="true" />
              Voltar
            </Button>
          )}
          <Button disabled={busy} onClick={steps.advance}>
            {steps.editing ? "Voltar à conferência" : steps.step === 3 ? "Conferir" : "Continuar"}
            {steps.editing ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <ArrowRight size={18} aria-hidden="true" />
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
