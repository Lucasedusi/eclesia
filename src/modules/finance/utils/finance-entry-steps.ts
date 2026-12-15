import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import { centsSchema, localDateSchema, monthSchema } from "../validations/finance-catalog.schemas";
import { contributorSchema } from "../validations/finance-command.schemas";
import type { EntryFormState } from "./finance-entry-session";
import { parseMoneyInput } from "./finance-money";

export type EntryStep = 1 | 2 | 3 | 4;
export type EntryIssue = {
  step: Exclude<EntryStep, 4>;
  field: keyof EntryFormState;
  message: string;
};

function paymentIssue(state: EntryFormState, catalogs: FinanceEntryCatalogs): EntryIssue | null {
  if (!localDateSchema.safeParse(state.date).success)
    return { step: 2, field: "date", message: "Informe uma data válida." };
  if (!monthSchema.safeParse(state.referenceMonth).success)
    return { step: 2, field: "referenceMonth", message: "Confira o mês de referência." };
  const box = catalogs.cashboxes.find((b) => b.id === state.cashboxId && b.status === "ACTIVE");
  if (!box) return { step: 2, field: "cashboxId", message: "Selecione o caixa ou a conta." };
  const method = catalogs.paymentMethods.find(
    (m) => m.id === state.paymentMethodId && m.status === "ACTIVE",
  );
  if (!method || !box.paymentMethodIds.includes(method.id))
    return {
      step: 2,
      field: "paymentMethodId",
      message: "Escolha uma forma de pagamento para este caixa.",
    };
  if (method.requiresReference && !state.paymentReference.trim())
    return {
      step: 2,
      field: "paymentReference",
      message: "Informe a referência exigida para esta forma de pagamento.",
    };
  return null;
}

export function reusablePayment(state: EntryFormState, catalogs: FinanceEntryCatalogs) {
  return !paymentIssue({ ...state, paymentReference: "" }, catalogs);
}

// Check the current section on advance, and all dependencies after a review edit.
export function entryStepIssue(
  state: EntryFormState,
  catalogs: FinanceEntryCatalogs,
  direction: "INCOME" | "EXPENSE",
  only?: EntryIssue["step"],
): EntryIssue | null {
  if (!only || only === 1) {
    if (!contributorSchema.safeParse(state.contributor).success)
      return {
        step: 1,
        field: "contributor",
        message: state.contributor
          ? "Informe um nome com pelo menos dois caracteres."
          : "Selecione um resultado da busca ou mude o tipo de identificação.",
      };
  }
  if (!only || only === 2) {
    const issue = paymentIssue(state, catalogs);
    if (issue) return issue;
  }
  if (only && only !== 3) return null;
  let cents: number;
  try {
    cents = parseMoneyInput(state.amount);
  } catch {
    cents = 0;
  }
  if (!centsSchema.safeParse(cents).success)
    return { step: 3, field: "amount", message: "Informe um valor válido maior que zero." };
  const category = catalogs.categories.find((c) => c.id === state.categoryId && c.status === "ACTIVE");
  if (!category || (category.direction !== "BOTH" && category.direction !== direction))
    return { step: 3, field: "categoryId", message: "Selecione a categoria." };
  if (
    (category.isTithe || category.requiresPerson) &&
    state.contributor?.kind !== "MEMBER" &&
    state.contributor?.kind !== "UNREGISTERED"
  )
    return {
      step: 3,
      field: "categoryId",
      message: "Esta categoria exige uma pessoa. Altere a identificação ou escolha outra categoria.",
    };
  if (!catalogs.departments.some((d) => d.id === state.departmentId && d.status === "ACTIVE"))
    return { step: 3, field: "departmentId", message: "Selecione o departamento." };
  if (
    category.isTithe &&
    !catalogs.classifications.some((c) => c.id === state.titheClassificationId && c.status === "ACTIVE")
  )
    return { step: 3, field: "titheClassificationId", message: "Selecione a classificação do dízimo." };
  return null;
}
