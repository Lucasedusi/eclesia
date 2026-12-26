"use client";
import { useTrackedFinanceAction } from "../components/finance-recovery";
import { useFinanceSubmission } from "../hooks/use-finance-submission";
import { FinanceDateField } from "./finance-date-field";
import { FinanceSelect } from "./finance-select";
import { FinanceMoneyInput } from "./finance-money-input";
import { useFinanceMobileViewport } from "../hooks/use-finance-entry-viewport";
import { useFinanceEntrySteps } from "../hooks/use-finance-entry-steps";
import {
  EntryField, EntryHeading, EntryProgress, EntryReview, EntryStepActions,
} from "./finance-entry-steps";
import { desktopChanges, DesktopEntryActions, DesktopEntryReview } from "./finance-desktop-entry";
import { useFinanceReceiptPrint } from "../hooks/use-finance-receipt-print";
import { receiptPlatform } from "../utils/finance-thermal-print";
import { closePrintWindow, reservePrintWindow, showPrintWindow } from "../utils/finance-print-window";
import { FinanceEntryConfirmation, type ConfirmedEntry } from "./finance-entry-confirmation";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";

import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import type { FinanceCapabilities } from "../types/finance.types";
import type { FinanceTransactionDetail } from "../types/finance-query.types";
import type {
  FinanceCommand,
  FinanceMutationResult,
} from "../types/finance-command.types";
import { financeCommandSchema, financeCorrectionReasonSchema } from "../validations/finance-command.schemas";
import { submitFinanceCommand } from "../actions/finance-command.actions";
import {
  parseMoneyInput,
  formatMoney,
  centsToDecimal,
} from "../utils/finance-money";
import {
  newEntryState,
  nextEntryDefaults,
  updateEntryState,
  type EntryFormState,
} from "../utils/finance-entry-session";
import { financeLocation } from "../utils/finance-navigation";
import { transactionContributor } from "../utils/finance-identification";
import { FinanceContributorPicker } from "./finance-contributor-picker";
import {
  FinanceDocumentFields,
  type AttachedDocument,
} from "./finance-document-fields";
import { useFinanceDirtyGuard, useFinanceNavigation } from "./finance-shell";
import type { BankImportDraft } from "../import/schemas";
import type { FinanceActionResult } from "../types/finance.types";
type SaveAction = "SAVE" | "CONTINUE" | "PRINT";
export type BankImportDraftControl = { saveDraft: () => Promise<boolean> };
export type BankImportEntry = {
  draftControl: Ref<BankImportDraftControl>;
  draft: BankImportDraft;
  amountCents: number;
  submit: (
    command: FinanceCommand,
  ) => Promise<FinanceActionResult<FinanceMutationResult>>;
  saveDraft: (draft: BankImportDraft) => Promise<boolean>;
};
type Line = Pick<
  EntryFormState,
  | "categoryId"
  | "departmentId"
  | "amount"
  | "titheClassificationId"
  | "description"
  | "notes"
  | "documentNumber"
>;
function seed(date: string, t?: FinanceTransactionDetail): EntryFormState {
  const state = newEntryState(date);
  if (!t) return state;
  return {
    ...state,
    date: t.date,
    referenceMonth: t.referenceMonth,
    referenceMonthManual: true,
    cashboxId: t.cashboxId,
    paymentMethodId: t.paymentMethodId,
    categoryId: t.categoryId,
    departmentId: t.departmentId,
    amount: centsToDecimal(t.amountCents).replace(".", ","),
    titheClassificationId: t.titheClassificationId,
    description: t.description ?? "",
    notes: t.notes ?? "",
    documentNumber: t.documentNumber ?? "",
    contributor: transactionContributor(t),
    personLabel: t.personName ?? "",
    beneficiaryName: t.beneficiaryName ?? "",
    paymentReference: t.paymentReference ?? "",
  };
}
export function FinanceEntryForm({
  unit,
  month,
  date,
  catalogs,
  capabilities,
  direction = "INCOME",
  initialTransaction,
  onConfirmed,
  canIssueReceipts = false,
  onClose,
  onStatusChange,
  guided = false,
  bankImport,
}: {
  unit: string;
  month: string;
  date: string;
  catalogs: FinanceEntryCatalogs;
  capabilities: FinanceCapabilities;
  direction?: "INCOME" | "EXPENSE";
  initialTransaction?: FinanceTransactionDetail;
  onConfirmed?: (saved: ConfirmedEntry) => void;
  canIssueReceipts?: boolean;
  onClose?: () => void;
  onStatusChange?: (status: { dirty: boolean; busy: boolean }) => void;
  guided?: boolean;
  bankImport?: BankImportEntry;
}) {
  const printer = useFinanceReceiptPrint(unit, canIssueReceipts ? month : "disabled");
  const desktopEntry = !guided && !bankImport;
  const submitTracked = useTrackedFinanceAction(submitFinanceCommand);
  const { active, busy, begin, finish } = useFinanceSubmission<SaveAction | "DRAFT">();
  const financeNavigation = useFinanceNavigation(),
    form = useRef<HTMLFormElement>(null),
    focusAfterSelection = useRef(false),
    pending = useRef<FinanceCommand | null>(null),
    retryAction = useRef<SaveAction>("SAVE"),
    operationKey = useRef("");
  const [state, setState] = useState<EntryFormState>(() => {
      const initial = bankImport?.draft.state ?? seed(date, initialTransaction);
      return direction === "EXPENSE" && !initial.contributor
        ? { ...initial, contributor: { kind: "COLLECTIVE" as const } }
        : initial;
    }),
    [extra, setExtra] = useState<Line[]>(bankImport?.draft.extra ?? []),
    [savedDocumentIds, setSavedDocumentIds] = useState<string[]>(
      bankImport?.draft.state.documentIds ?? [],
    ),
    [files, setFiles] = useState<AttachedDocument[]>([]),
    [dirty, setDirty] = useState(false),
    [uploading, setUploading] = useState(false),
    [unconfirmedFile, setUnconfirmedFile] = useState(false),
    [ambiguous, setAmbiguous] = useState(false),
    [error, setError] = useState(""),
    [memberDetail, setMemberDetail] = useState(""),
    [confirmation, setConfirmation] = useState<ConfirmedEntry | null>(
      null,
    ),
    [reason, setReason] = useState(""),
    [invalidReason, setInvalidReason] = useState(false),
    [identityVersion, setIdentityVersion] = useState(0);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const reasonError = useId();
  const correcting = !bankImport && Boolean(initialTransaction);
  const groupCorrection = Boolean(initialTransaction?.attendanceId);
  const newManualEntry = !initialTransaction && !bankImport;
  const steps = useFinanceEntrySteps({
    correction: correcting ? (groupCorrection ? "attendance" : "single") : undefined,
    enabled: guided, desktopEntry, form, state, catalogs, direction, dirty: dirty || unconfirmedFile, onClose,
    onStartEntry: confirmation ? clearConfirmation : undefined,
    locked: busy || uploading || ambiguous || unconfirmedFile, clearError: () => setError(""),
  });
  const person = state.personLabel.trim() || state.beneficiaryName ||
    (direction === "INCOME" ? "Contribuição coletiva" : "Sem identificação");
  const lines: Line[] = [state, ...extra],
    collective =
      direction === "INCOME" && state.contributor?.kind === "COLLECTIVE";
  const boxes = catalogs.cashboxes.filter(
      (b) => b.status === "ACTIVE" || b.id === state.cashboxId,
    ),
    box = boxes.find((b) => b.id === state.cashboxId),
    methods = catalogs.paymentMethods.filter(
      (m) => m.status === "ACTIVE" && box?.paymentMethodIds.includes(m.id),
    );
  const requiresReference = methods.some(
    (method) => method.id === state.paymentMethodId && method.requiresReference,
  );
  const categories = catalogs.categories.filter(
    (c) =>
      c.status === "ACTIVE" &&
      (c.direction === direction || c.direction === "BOTH"),
  );
  const deliveryTransfer = !initialTransaction && direction === "INCOME" && financeNavigation.headquartersId === unit &&
    state.contributor?.kind === "CONGREGATION" && state.contributor.congregationId !== unit &&
    lines.some(line => categories.some(category => category.id === line.categoryId && category.informativeRole === "TRANSFER"));
  const total = lines.reduce((sum, l) => {
    try {
      return sum + parseMoneyInput(l.amount);
    } catch {
      return sum;
    }
  }, 0);
  const changes = desktopChanges(desktopEntry ? initialTransaction : undefined, state, total,
    Boolean(initialTransaction && categories.find(category => category.id === state.categoryId)?.isTithe));
  function clearConfirmation() {
    printer.reset();
    setConfirmation(null);
  }
  function change(patch: Partial<EntryFormState>) {
    if (confirmation) clearConfirmation();
    if (!bankImport) {
      if (steps.issue && steps.issue.field in patch) steps.clearIssue();
      setError("");
    }
    setState((current) => updateEntryState(current, patch));
    setDirty(true);
  }
  function changeLine(index: number, patch: Partial<Line>) {
    if (index === 0) change(patch);
    else {
      setExtra((current) =>
        current.map((l, i) => (i === index - 1 ? { ...l, ...patch } : l)),
      );
      setDirty(true);
    }
  }
  function discard() {
    if (busy || uploading || ambiguous) return false;
    setState(bankImport?.draft.state ?? seed(date, initialTransaction));
    setExtra(bankImport?.draft.extra ?? []);
    setFiles([]);
    setDirty(false);
    pending.current = null;
    operationKey.current = "";
    setAmbiguous(false);
    onClose?.();
    return true;
  }
  async function save(action: SaveAction = "SAVE"): Promise<boolean> {
    if (busy || uploading) return false;
    if (!bankImport) {
      if (ambiguous) action = retryAction.current;
      else if ((guided && steps.step !== 4) || unconfirmedFile || !steps.validate()) return false;
      else if (correcting && !financeCorrectionReasonSchema.safeParse(reason).success) {
        setInvalidReason(true);
        reasonField.current?.focus({ preventScroll: true });
        reasonField.current?.scrollIntoView({ block: "center" });
        return false;
      }
    }
    if (action === "PRINT" && !canIssueReceipts) return false;
    if (!ambiguous && !state.contributor) {
      setError("Selecione uma pessoa ou escolha o tipo de identificação adequado.");
      form.current?.querySelector<HTMLElement>("[data-person-search]")?.focus();
      return false;
    }
    if ((bankImport && !ambiguous && !form.current?.reportValidity()) || !begin(action)) return false;
    let popup: Window | null = null;
    const submittedForm = form.current;
    const legacyPrint = action === "PRINT" && receiptPlatform(navigator) === "ios-legacy";
    let receiptToPrint: string | null = null;
    clearConfirmation();
    setError("");
    try {
      if (!pending.current) {
        if (bankImport && total !== bankImport.amountCents) {
          setError(
            "A soma das contribuições deve ser igual ao valor do extrato.",
          );
          return false;
        }
        operationKey.current ||= crypto.randomUUID();
        const contributor = state.contributor;
        const payment = {
          date: state.date,
          referenceMonth: state.referenceMonth,
          cashboxId: state.cashboxId,
          paymentMethodId: state.paymentMethodId,
          contributor,
          beneficiaryName:
            direction === "EXPENSE" && state.contributor?.kind === "COLLECTIVE"
              ? state.beneficiaryName
              : undefined,
          paymentReference: state.paymentReference,
          documentIds: state.documentIds,
        };
        const items = lines.map((l) => ({
          categoryId: l.categoryId,
          departmentId: l.departmentId,
          amountCents: parseMoneyInput(l.amount),
          titheClassificationId: catalogs.categories.find(
            (c) => c.id === l.categoryId,
          )?.isTithe
            ? l.titheClassificationId
            : null,
          description: l.description,
          notes: l.notes,
          documentNumber: l.documentNumber,
        }));
        const input = initialTransaction
          ? {
              kind: "CORRECT_TRANSACTION",
              operationKey: operationKey.current,
              congregationId: unit,
              id: initialTransaction.id,
              expectedRevision: initialTransaction.revision,
              reason,
              replacement: { ...payment, direction, item: items[0] },
            }
          : {
              kind: "RECORD",
              operationKey: operationKey.current,
              congregationId: unit,
              mode: bankImport && direction === "INCOME" ? "ATTENDANCE" : "SINGLE",
              direction,
              ...payment,
              items,
              issueReceipt: true,
            };
        const parsed = financeCommandSchema.safeParse(input);
        if (!parsed.success) {
          setError(
            parsed.error.issues
              .map((i) =>
                i.path.includes("contributor")
                  ? "Informe quem pagou ou recebeu, ou selecione a opção sem identificação quando disponível."
                  : i.message,
              )
              .join(" "),
          );
          return false;
        }
        retryAction.current = action;
        pending.current = parsed.data;
      }
      if (legacyPrint) popup = reservePrintWindow();
      const result = bankImport
        ? await bankImport.submit(pending.current)
        : await submitTracked(pending.current);
      if (!result.ok) {
        closePrintWindow(popup);
        setError(result.message);
        if (result.code === "UNAVAILABLE") {
          setAmbiguous(true);
        } else {
          pending.current = null;
          setAmbiguous(false);
        }
        return false;
      }
      pending.current = null;
      operationKey.current = "";
      setAmbiguous(false);
      setDirty(false);
      if (bankImport) return true;
      const saved: ConfirmedEntry = { receiptId: result.data.receiptId, printing: "none" };
      if (legacyPrint && result.data.receiptId) {
        const url =
          financeLocation(
            `/financeiro/comprovantes/${result.data.receiptId}`,
            unit,
            month,
          ) + "&imprimir=1";
        saved.printing = showPrintWindow(popup, url) ? "requested" : "blocked";
      } else if (action === "PRINT" && saved.receiptId) {
        saved.printing = "requested";
        receiptToPrint = saved.receiptId;
      } else closePrintWindow(popup);
      if (initialTransaction || (!guided && action === "SAVE")) {
        if (newManualEntry) onConfirmed?.(saved);
        onClose?.();
      } else {
        if (guided) steps.restart();
        setConfirmation(saved);
        setMemberDetail("");
        setState(nextEntryDefaults(state, "", direction));
        setExtra([]);
        setFiles([]);
        setSavedDocumentIds([]);
        setIdentityVersion((v) => v + 1);
      }
    } catch {
      closePrintWindow(popup);
      if (pending.current) setAmbiguous(true);
      setError(
        pending.current
          ? "Não foi possível confirmar. Tente de novo para conferir a mesma operação."
          : "Confira os valores. Use vírgula para os centavos, por exemplo 200,00.",
      );
      return false;
    } finally {
      finish();
    }
    // Printing is independent of the completed financial operation.
    if (receiptToPrint && submittedForm?.isConnected && !document.hidden) {
      void printer.request(receiptToPrint);
    }
    return true;
  }
  async function saveDraft() {
    if (!bankImport || busy || uploading || ambiguous) return false;
    if (!begin("DRAFT")) return false;
    setError("");
    try {
      const saved = await bankImport.saveDraft({ state, extra });
      if (saved) setDirty(false);
      return saved;
    } finally {
      finish();
    }
  }
  useImperativeHandle(bankImport?.draftControl, () => ({ saveDraft }));
  useEffect(() => {
    onStatusChange?.({
      dirty: dirty || ambiguous || unconfirmedFile,
      busy: busy || uploading || ambiguous,
    });
  }, [dirty, ambiguous, busy, uploading, unconfirmedFile, onStatusChange]);
  function focusNextField() {
    const target = form.current?.querySelector<HTMLElement>(
      "[data-person-search], input:required:invalid, select:required:invalid, [data-entry-amount]",
    );
    if (target && window.matchMedia("(max-width: 760px)").matches) {
      target.focus({ preventScroll: true });
      const selected = form.current?.querySelector<HTMLElement>(".finance-member-choice");
      const body = selected?.closest<HTMLElement>("[data-modal-body]");
      if (selected && body) {
        body.scrollTop += selected.getBoundingClientRect().top - body.getBoundingClientRect().top - 12;
      }
      if (!body || target.getBoundingClientRect().bottom > window.innerHeight - 104)
        target.scrollIntoView({ block: "center" });
    } else target?.focus();
  }
  // Complete the focus transition in this commit, before the operator
  // can start typing in a different field.
  useLayoutEffect(() => {
    if (focusAfterSelection.current && guided) {
      focusAfterSelection.current = false;
      // Changing the identification type must not open the next field's keyboard.
      if (document.activeElement instanceof HTMLSelectElement && form.current?.contains(document.activeElement)) return;
      const selected = form.current?.querySelector<HTMLElement>(".finance-selected-person");
      const next = selected?.matches(".finance-member-choice")
        ? selected
        : selected?.querySelector("button") ?? form.current?.querySelector<HTMLElement>("[data-person-search]");
      next?.focus({ preventScroll: true });
      if (selected?.matches(".finance-member-choice")) selected.closest("[data-entry-scroll]")?.scrollTo(0, 0);
      else next?.scrollIntoView({ block: "nearest" });
    } else if (focusAfterSelection.current) {
      focusAfterSelection.current = false;
      focusNextField();
    }
  });
  useLayoutEffect(() => {
    if (!identityVersion) return;
    if (guided || window.matchMedia("(max-width: 760px)").matches) {
      form.current?.querySelector("[data-entry-scroll]")?.scrollTo(0, 0);
      form.current?.closest("[data-modal-body]")?.scrollTo(0, 0);
      form.current?.querySelector<HTMLElement>('[role="status"]')?.focus({ preventScroll: true });
    } else focusNextField();
  }, [identityVersion, guided]);
  useFinanceMobileViewport(form, guided);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (guided || !viewport) return;
    const keepFocusedFieldVisible = () => {
      if (
        !window.matchMedia("(max-width: 760px)").matches ||
        viewport.height >= window.innerHeight * 0.85
      )
        return;
      const focused = document.activeElement;
      if (
        focused instanceof HTMLElement &&
        form.current?.contains(focused) &&
        focused.matches("input, select, textarea")
      )
        focused.scrollIntoView({ block: "center", inline: "nearest" });
    };
    keepFocusedFieldVisible();
    viewport.addEventListener("resize", keepFocusedFieldVisible);
    return () => viewport.removeEventListener("resize", keepFocusedFieldVisible);
  }, [guided]);
  useLayoutEffect(() => {
    if (bankImport || !error) return;
    const notice = form.current?.querySelector<HTMLElement>("[data-entry-error]");
    notice?.focus({ preventScroll: true });
    notice?.scrollIntoView({ block: "nearest" });
  }, [bankImport, error]);
  useFinanceDirtyGuard(
    dirty || ambiguous || (!bankImport && (uploading || unconfirmedFile)),
    guided || ambiguous || uploading || unconfirmedFile ? undefined : () => (bankImport ? saveDraft() : save("SAVE")),
    discard,
  );

  const justification = initialTransaction && (
    <div className="stack">
      <label>
        Justificativa da correção
        <textarea ref={reasonField} required minLength={5} maxLength={1000}
          placeholder={correcting ? "Explique o motivo da alteração" : undefined}
          aria-invalid={invalidReason || undefined} aria-describedby={invalidReason ? reasonError : undefined}
          disabled={busy || ambiguous} value={reason}
          onChange={event => {
            setReason(event.target.value);
            setInvalidReason(false);
            setDirty(true);
          }} />
      </label>
      {invalidReason && <span role="alert" id={reasonError}>Informe uma justificativa com pelo menos 5 caracteres.</span>}
    </div>
  );
  return (
    <form
      ref={form}
      key={identityVersion}
      data-direction={desktopEntry ? direction : undefined}
      noValidate={!bankImport}
      onKeyDown={desktopEntry && newManualEntry ? event => {
        if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || event.altKey ||
            event.defaultPrevented || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (event.repeat || busy || uploading || ambiguous || unconfirmedFile ||
            event.currentTarget.querySelector('[aria-expanded="true"], [role="listbox"]') ||
            !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) ||
            event.target.matches('[data-person-search], [type="file"]')) return;
        if (event.shiftKey && !canIssueReceipts) return;
        void save(event.shiftKey ? "PRINT" : "CONTINUE");
      } : undefined}
      onChangeCapture={confirmation ? event => {
        if (!(event.target as HTMLElement).closest("[data-entry-options]")) clearConfirmation();
      } : undefined}
      className={guided ? (correcting ? "entry-steps entry-correction" : "entry-steps") :
        bankImport
          ? "finance-attendance-form"
          : "desktop-entry-form"
      }
      onSubmit={(e) => {
        e.preventDefault();
        if (bankImport) void save();
      }}
    >
      {guided && !correcting && <EntryProgress steps={steps} direction={direction} />}
      <div data-entry-scroll={!bankImport || undefined}
        className={guided ? "entry-scroll stack" : desktopEntry ? "desk-scroll stack" : "entry-contents"}>
      {confirmation && (!guided || (steps.step === 1 && !dirty)) && (
        <FinanceEntryConfirmation printer={printer} saved={confirmation} unit={unit} month={month} canIssue={canIssueReceipts}
          onDismiss={() => {
            clearConfirmation();
            if (guided) form.current?.querySelector<HTMLElement>("[data-entry-heading]")?.focus({ preventScroll: true });
            else focusNextField();
          }} mobile={guided}
        />
      )}
      {desktopEntry && initialTransaction && (
        <div tabIndex={-1} data-desktop-correction className="desk-original">
          <strong>{direction === "INCOME" ? "Entrada" : "Saída"} · {formatMoney(initialTransaction.amountCents)}</strong>
          <span>Revise as alterações e informe a justificativa antes de salvar.</span>
        </div>
      )}
      {guided && <EntryHeading steps={steps} direction={direction} person={person} />}
      {correcting && steps.step === 4 && steps.issue && (
        <div role="alert" tabIndex={-1} data-correction-alert>{steps.issue.message}</div>
      )}
      {error && <div role="alert" tabIndex={-1} data-entry-error>{error}</div>}
      {ambiguous && (
        <div className="notice">
          O preenchimento está preservado. Confirme esta tentativa antes de
          fazer outro lançamento.
        </div>
      )}
      <fieldset
        hidden={guided && steps.step === 4}
        disabled={busy || ambiguous}
        className="stack finance-entry-fields"
        style={{ border: 0, padding: 0, minWidth: 0 }}
      >
        <section hidden={guided && steps.step !== 1} className="stack finance-form-section">
          {!guided && <h3>Identificação</h3>}
          <EntryField name="contributor" changed={changes.contributor} issue={steps.issue}>
          {groupCorrection ? (
            <p className="notice">
              A identificação e o recebimento pertencem ao atendimento inteiro.
              Você pode corrigir a contribuição abaixo. Para alterar os dados
              comuns, cancele o atendimento e registre cada contribuição separadamente.
            </p>
          ) : (
            <FinanceContributorPicker
              key={identityVersion}
              unit={unit}
              direction={direction}
              value={state.contributor}
              label={state.personLabel}
              canLookup={capabilities.lookupContributors}
              guided={guided}
              desktopEntry={desktopEntry}
              allowCredential={!newManualEntry && !(guided && correcting)}
              initialKind={state.identificationKind}
              detail={memberDetail}
              onChange={(contributor, personLabel, suggested, detail) => {
                setMemberDetail(detail ?? "");
                setError("");
                focusAfterSelection.current = (newManualEntry || correcting) && (
                  !contributor || contributor.kind === "MEMBER" || contributor.kind === "CONGREGATION"
                );
                change({
                  contributor,
                  personLabel,
                  beneficiaryName: "",
                  titheClassificationId: suggested ?? null,
                });
                setExtra((current) =>
                  current.map((l) => ({
                    ...l,
                    titheClassificationId: suggested ?? null,
                  })),
                );
              }}
            />
          )}
          </EntryField>
          {direction === "EXPENSE" &&
            state.contributor?.kind === "COLLECTIVE" &&
            state.beneficiaryName && (
              <p className="notice">
                Identificação anterior: {state.beneficiaryName}. Selecione um
                tipo acima para alterá-la.
              </p>
            )}
          {collective && (
            <div className="stack">
              <label>
                Descrição da contribuição
                <input
                  maxLength={1000}
                  placeholder="Ex.: Oferta do culto de ensino"
                  value={state.description}
                  data-changed={changes.description || undefined} onChange={(e) => change({ description: e.target.value })}
                />
              </label>
              <small className="muted">
                Opcional. Esta descrição aparecerá no relatório.
              </small>
            </div>
          )}
        </section>
        <div className="entry-contents" hidden={guided && steps.step !== 2}>
        {!guided && <h3 className="finance-section-title">
          {direction === "EXPENSE" ? "Pagamento" : "Recebimento"}
        </h3>}
        <div className={desktopEntry ? "desk-payment" : "entry-contents"}>
        <div className="grid finance-entry-dates">
          <EntryField name="date" changed={changes.date} issue={steps.issue}>
            <FinanceDateField label="Data" value={state.date} withCalendar entryFocus
              disabled={groupCorrection || Boolean(bankImport)} onChange={date => change({ date })} />
          </EntryField>
          <EntryField name="referenceMonth" changed={changes.referenceMonth} issue={steps.issue}>
            <FinanceDateField label="Mês de referência" monthOnly withCalendar value={state.referenceMonth}
              onChange={iso => change({ referenceMonth: iso })} />
          </EntryField>
        </div>
        <div className="grid">
          <EntryField name="cashboxId" changed={changes.cashboxId} issue={steps.issue}>
            <FinanceSelect desktopEntry={desktopEntry} guided={guided} label="Caixa ou conta"
              value={state.cashboxId}
              required
              disabled={groupCorrection || Boolean(bankImport)}
              onChange={(e) => {
                const b = boxes.find((v) => v.id === e.target.value),
                  available = catalogs.paymentMethods.filter(
                    (m) =>
                      m.status === "ACTIVE" &&
                      b?.paymentMethodIds.includes(m.id),
                  );
                change({
                  cashboxId: e.target.value,
                  ...(newManualEntry ? { paymentReference: "" } : {}),
                  paymentMethodId:
                    available.length === 1 ? available[0].id : "",
                });
              }}
            >
              <option value="">Selecione</option>
              {boxes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.status !== "ACTIVE" ? " (inativo)" : ""}
                </option>
              ))}
            </FinanceSelect>
          </EntryField>
          <EntryField name="paymentMethodId" changed={changes.paymentMethodId} issue={steps.issue}>
            <FinanceSelect desktopEntry={desktopEntry} guided={guided} label="Forma de pagamento"
              value={state.paymentMethodId}
              required
              disabled={groupCorrection}
              onChange={(e) => change({ paymentMethodId: e.target.value, ...(newManualEntry ? { paymentReference: "" } : {}) })}
            >
              <option value="">Selecione</option>
              {methods.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </FinanceSelect>
          </EntryField>
        </div>
        </div>
        {((newManualEntry && requiresReference) || correcting) && (
          <EntryField name="paymentReference" changed={changes.paymentReference} issue={steps.issue}>
            <label>
              Referência do pagamento
              <input required={requiresReference} pattern=".*\S.*" maxLength={160} value={state.paymentReference}
                onChange={(e) => change({ paymentReference: e.target.value })} />
            </label>
          </EntryField>
        )}
        </div>
        {deliveryTransfer && (!guided || steps.step !== 1) && <p className="muted" role="status">
          {state.referenceMonth && state.date.slice(0, 7) > state.referenceMonth
            ? `Este repasse conta para a entrega do relatório de ${state.referenceMonth.split("-").reverse().join("/")}.`
            : "Para registrar a entrega pelo repasse, escolha um mês de referência anterior à data do lançamento."}
        </p>}
        <div className="entry-contents" hidden={guided && steps.step !== 3}>
        {bankImport && extra.length > 0 && (
          <div className="bank-import-warning">
            <p>
              Este rascunho antigo divide o movimento em várias contribuições.
              As classificações foram preservadas.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                if (
                  !window.confirm(
                    "Unificar o valor na primeira classificação e remover as demais contribuições deste rascunho?",
                  )
                )
                  return;
                setExtra([]);
                setState((current) => ({
                  ...current,
                  amount: centsToDecimal(bankImport.amountCents).replace(
                    ".",
                    ",",
                  ),
                }));
                setDirty(true);
              }}
            >
              Usar uma classificação
            </Button>
          </div>
        )}
        {lines.map((line, index) => {
          const category = catalogs.categories.find(
            (c) => c.id === line.categoryId,
          );
          const amountField = (
            <EntryField name="amount" changed={changes.amount} issue={steps.issue}>
              <label>
                  Valor (R$)
                  <FinanceMoneyInput
                    data-entry-amount
                    aria-description={changes.amount ? "Valor alterado nesta correção" : undefined}
                    readOnly={Boolean(bankImport) && extra.length === 0}
                    inputMode="decimal"
                    value={line.amount}
                    placeholder="0,00"
                    required
                    onChange={(e) =>
                      changeLine(index, { amount: e.target.value })
                    }
                  />
                </label>
            </EntryField>
          );
          return (
            <fieldset
              className="stack finance-form-section"
              key={index}
              style={{
                minWidth: 0,
                border: bankImport && direction === "INCOME" ? undefined : 0,
                padding: bankImport && direction === "INCOME" ? 18 : 0,
              }}
            >
              {!guided && <legend>
                {direction === "EXPENSE"
                    ? "Dados da saída"
                    : "Dados da entrada"}
              </legend>}
              {collective && index > 0 && (
                <label>
                  Descrição da contribuição {index + 1}
                  <input
                    maxLength={1000}
                    placeholder="Ex.: Oferta de missões"
                    value={line.description}
                    onChange={(e) =>
                      changeLine(index, { description: e.target.value })
                    }
                  />
                </label>
              )}
              {guided && amountField}
              <div className={desktopEntry ? "desk-data" : "entry-contents"}>
              {desktopEntry && amountField}
              <div className="grid">
                <EntryField name="categoryId" changed={changes.categoryId} issue={steps.issue}>
                  <FinanceSelect desktopEntry={desktopEntry} guided={guided} alwaysSearch label="Categoria"
                    value={line.categoryId}
                    required
                    onChange={(e) => {
                      const c = categories.find((v) => v.id === e.target.value);
                      changeLine(index, {
                        categoryId: e.target.value,
                        ...(c?.departmentId
                          ? { departmentId: c.departmentId }
                          : {}),
                      });
                    }}
                  >
                    <option value="">Selecione</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </FinanceSelect>
                </EntryField>
                <EntryField name="departmentId" changed={changes.departmentId} issue={steps.issue}>
                  <FinanceSelect desktopEntry={desktopEntry} guided={guided} label="Departamento"
                    value={line.departmentId}
                    required
                    onChange={(e) =>
                      changeLine(index, { departmentId: e.target.value })
                    }
                  >
                    <option value="">Selecione</option>
                    {catalogs.departments
                      .filter((d) => d.status === "ACTIVE")
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </FinanceSelect>
                </EntryField>
              </div>
              <div className="grid">
                {bankImport && amountField}
                {category?.isTithe && (
                  <EntryField name="titheClassificationId" changed={changes.titheClassificationId} issue={steps.issue}>
                    <FinanceSelect desktopEntry={desktopEntry} guided={guided} alwaysSearch label="Classificação do dízimo"
                      value={line.titheClassificationId ?? ""}
                      required
                      onChange={(e) =>
                        changeLine(index, {
                          titheClassificationId: e.target.value || null,
                        })
                      }
                    >
                      <option value="">Selecione</option>
                      {catalogs.classifications
                        .filter((c) => c.status === "ACTIVE")
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </FinanceSelect>
                  </EntryField>
                )}
              </div>
              </div>
            </fieldset>
          );
        })}
        <details
          open={state.detailsOpen}
          onToggle={(e) => {
            if (!bankImport && (uploading || unconfirmedFile)) {
              e.currentTarget.open = true;
              return;
            }
            const open = e.currentTarget.open;
            if (open !== state.detailsOpen)
              setState((current) => ({ ...current, detailsOpen: open }));
          }}
        >
          <summary className="muted" style={{ cursor: "pointer" }}>
            {collective ? "Documento" : "Documento, descrição"}
            {!newManualEntry && ", observações"} e anexos
          </summary>
          <div className="stack" style={{ marginTop: 16 }}>
            <label>
              Número do documento
              <input
                maxLength={80}
                value={state.documentNumber}
                data-changed={changes.documentNumber || undefined} onChange={(e) => change({ documentNumber: e.target.value })}
              />
            </label>
            {!collective && (
              <label>
                Descrição
                <input
                  maxLength={1000}
                  value={state.description}
                  data-changed={changes.description || undefined} onChange={(e) => change({ description: e.target.value })}
                />
              </label>
            )}
            {!newManualEntry && (
              <>
                <label>
                  Observações
                  <textarea
                    maxLength={1000}
                    value={state.notes}
                    data-changed={changes.notes || undefined} onChange={(e) => change({ notes: e.target.value })}
                  />
                </label>
                {!correcting && <label>
                  Referência do pagamento
                  <input
                    maxLength={160}
                    value={state.paymentReference}
                    onChange={(e) => change({ paymentReference: e.target.value })}
                  />
                </label>}
              </>
            )}
            {correcting && initialTransaction && initialTransaction.documents.length > 0 && (
              <div className="stack">
                <strong>Anexos já vinculados</strong>
                {initialTransaction.documents.map(document => <span key={document.id}>{document.name}</span>)}
              </div>
            )}
            <FinanceDocumentFields
              unit={unit}
              value={files}
              onChange={(next) => {
                setFiles(next);
                change({
                  documentIds: [...savedDocumentIds, ...next.map((d) => d.id)],
                });
              }}
              onBusy={setUploading}
              onPending={bankImport ? undefined : setUnconfirmedFile}
            />
            {bankImport && savedDocumentIds.length > 0 && (
              <div className="row">
                <span>
                  {savedDocumentIds.length} anexo(s) preservado(s) no rascunho.
                </span>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSavedDocumentIds([]);
                    change({ documentIds: files.map((d) => d.id) });
                  }}
                >
                  Remover anexos salvos
                </Button>
              </div>
            )}
          </div>
        </details>
        {bankImport && justification}
        </div>
      </fieldset>
      {guided && steps.step === 4 && (
        <EntryReview state={state} catalogs={catalogs} direction={direction} total={total}
          linkedDocuments={initialTransaction?.documents.length}
          person={person} detail={memberDetail} steps={steps} locked={busy || ambiguous} />
      )}
      {desktopEntry && (
        <DesktopEntryReview changes={changes} state={state} initial={initialTransaction} catalogs={catalogs}
          income={direction === "INCOME"} total={total} detail={memberDetail} />
      )}
      {(desktopEntry || (guided && steps.step === 4)) && justification}
      </div>
      {guided ? (
        <EntryStepActions steps={steps} direction={direction} reason={reason} busy={busy || uploading || unconfirmedFile}
          active={active} ambiguous={ambiguous} canPrint={canIssueReceipts} save={action => void save(action)} />
      ) : desktopEntry ? (
        <DesktopEntryActions income={direction === "INCOME"} correction={correcting}
          active={active} locked={busy || uploading || unconfirmedFile} ambiguous={ambiguous}
          canPrint={canIssueReceipts} save={action => void save(action)} />
      ) : (
      <aside className="finance-attendance-summary finance-entry-summary stack">
        <section
          className="finance-entry-review stack"
          aria-label="Conferência do lançamento"
        >
          <h3>Conferir antes de confirmar</h3>
          <dl>
            <div>
              <dt>{direction === "EXPENSE" ? "Pago a" : "Recebido de"}</dt>
              <dd>
                {state.personLabel ||
                  state.beneficiaryName ||
                  (direction === "INCOME" &&
                  state.contributor?.kind === "COLLECTIVE"
                    ? "Contribuição coletiva"
                    : "Não informado")}
                {memberDetail && <small>{memberDetail}</small>}
              </dd>
            </div>
            <div>
              <dt>Data</dt>
              <dd>{state.date.split("-").reverse().join("/")}</dd>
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
              <dd>
                {catalogs.paymentMethods.find(
                  (method) => method.id === state.paymentMethodId,
                )?.name || "Não selecionada"}
              </dd>
            </div>
          </dl>
          <div className="finance-entry-review-items">
            <span className="muted">
              {lines.length}{" "}
              {direction === "EXPENSE"
                ? lines.length === 1
                  ? "item"
                  : "itens"
                : lines.length === 1
                  ? "contribuição"
                  : "contribuições"}
            </span>
            {lines.map((line, index) => (
              <div key={index} className="row spread">
                <span className="finance-entry-review-item-label">
                  <span>
                    {catalogs.categories.find(
                      (category) => category.id === line.categoryId,
                    )?.name || `Item ${index + 1} sem categoria`}
                  </span>
                  {line.departmentId && (
                    <small className="muted">
                      {
                        catalogs.departments.find(
                          (department) => department.id === line.departmentId,
                        )?.name
                      }
                    </small>
                  )}
                  {line.titheClassificationId && (
                    <small className="muted">
                      Dízimo:{" "}
                      {
                        catalogs.classifications.find(
                          (classification) =>
                            classification.id === line.titheClassificationId,
                        )?.name
                      }
                    </small>
                  )}
                </span>
                {bankImport && direction === "INCOME" && (
                  <strong>
                    {line.amount ? `R$ ${line.amount}` : "Sem valor"}
                  </strong>
                )}
              </div>
            ))}
          </div>
          <div className="finance-entry-review-total row spread">
            <span>Total do lançamento</span>
            <strong>{formatMoney(total)}</strong>
          </div>
        </section>
        <div className="finance-entry-actions">
          <div className="finance-entry-primary-action">
            <span className="finance-entry-primary-total">
              Total <strong>{formatMoney(total)}</strong>
            </span>
            <Button
              type="submit"
              variant={direction === "EXPENSE" ? "danger" : "primary"}
              aria-busy={active === "SAVE"}
              disabled={busy || uploading}
            >
              <span className="finance-action-icon">
                {active === "SAVE" ? (
                  <span className="finance-spinner" aria-hidden="true" />
                ) : (
                  <Save size={16} aria-hidden="true" />
                )}
              </span>
              <span className="finance-action-label">
                Salvar
              </span>
            </Button>
          </div>

        </div>
      </aside>
      )}
    </form>
  );
}
