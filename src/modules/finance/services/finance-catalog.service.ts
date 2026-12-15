import "server-only";
import { z } from "zod";
import { readFinanceRows } from "./finance-rows";
import { createClient } from "@/lib/supabase/server";
import type { FinanceContext } from "../types/finance.types";
import type {
  FinanceCatalogs,
  FinanceEntryCatalogs,
  ImportAccount,
  FinanceCatalogMutation,
} from "../types/finance-catalog.types";
import { financeCatalogSchema } from "../validations/finance-catalog.schemas";
import { decimalToCents } from "../utils/finance-money";
import { throwFinanceDatabaseError } from "../utils/finance-errors";
const catalogItem = z.object({ id: z.uuid(), name: z.string(), status: z.string() });
const entryCatalogs = z.object({
  departments: z.array(catalogItem),
  categories: z.array(catalogItem.extend({
    direction: z.string(), departmentId: z.uuid().nullable(), isTithe: z.boolean(), isOffering: z.boolean(),
    requiresPerson: z.boolean(), informativeRole: z.enum(["NONE", "TRANSFER", "PREBEND"]),
  })),
  classifications: z.array(catalogItem.extend({ roleId: z.uuid().nullable() })),
  paymentMethods: z.array(catalogItem.extend({ kind: z.string(), requiresReference: z.boolean().optional() })),
  cashboxes: z.array(catalogItem.extend({ kind: z.string(), paymentMethodIds: z.array(z.uuid()) })),
});

export async function listFinanceEntryCatalogs(
  context: FinanceContext,
): Promise<FinanceEntryCatalogs> {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  const client = await createClient();
  const { data, error } = await client.rpc("get_finance_entry_catalogs", {
    p_church_id: context.churchId,
    p_unit: context.congregationId,
  });
  if (error) throwFinanceDatabaseError(error);
  const parsed = entryCatalogs.safeParse(data);
  if (!parsed.success) throw new Error("UNAVAILABLE");
  for (const items of Object.values(parsed.data)) {
    if (new Set(items.map(item => item.id)).size !== items.length) throw new Error("UNAVAILABLE");
  }
  return parsed.data;
}

export async function listImportAccounts(
  context: FinanceContext,
): Promise<ImportAccount[]> {
  if (!context.capabilities.view || !context.capabilities.create) throw new Error("FORBIDDEN");
  const client = await createClient();
  const data = await readFinanceRows((from, to) => client.from("financial_cashboxes")
    .select("id,name,bank_name,account_number", { count: "exact" })
    .eq("church_id", context.churchId)
    .eq("congregation_id", context.congregationId)
    .eq("cashbox_type", "BANK_ACCOUNT")
    .eq("status", "ACTIVE")
    .is("deleted_at", null)
    .order("name")
      .order("id").range(from, to), row => row.id);
  return (data ?? []).map((box) => ({
    id: box.id,
    name: box.name,
    bankName: box.bank_name,
    accountNumber: box.account_number,
  }));
}

export async function listFinanceCatalogs(
  context: FinanceContext,
): Promise<FinanceCatalogs> {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  const c = await createClient();
  const church = context.churchId;
  const [departments, categories, classifications, methods, boxes, links, versions] = await Promise.all([
    readFinanceRows((from, to) => c.from("financial_departments")
      .select("id,name,status", { count: "exact" })
      .eq("church_id", church)
      .is("deleted_at", null)
      .is("congregation_id", null)
      .order("name")
      .order("id").range(from, to), row => row.id),
    readFinanceRows((from, to) => c.from("financial_categories")
      .select("id,name,status,category_type,department_id,is_tithe,is_offering,requires_member,informative_role", { count: "exact" })
      .eq("church_id", church)
      .is("deleted_at", null)
      .order("name")
      .order("id").range(from, to), row => row.id),
    readFinanceRows((from, to) => c.from("financial_tithe_classifications")
      .select("id,name,status,role_id", { count: "exact" })
      .eq("church_id", church)
      .is("deleted_at", null)
      .order("name")
      .order("id").range(from, to), row => row.id),
    readFinanceRows((from, to) => c.from("financial_payment_methods")
      .select("id,name,status,method_type", { count: "exact" })
      .eq("church_id", church)
      .is("deleted_at", null)
      .order("name")
      .order("id").range(from, to), row => row.id),
    readFinanceRows((from, to) => c.from("financial_cashboxes")
      .select("id,name,status,congregation_id,cashbox_type,opening_date,opening_balance,current_balance,bank_name,agency,account_number", { count: "exact" })
      .eq("church_id", church)
      .eq("congregation_id", context.congregationId)
      .is("deleted_at", null)
      .order("name")
      .order("id").range(from, to), row => row.id),
    readFinanceRows((from, to) => c.from("financial_cashbox_payment_methods")
      .select("id,cashbox_id,payment_method_id", { count: "exact" })
      .eq("church_id", church)
      .is("deleted_at", null)
      .order("id").range(from, to), row => row.id),
    readFinanceRows((from, to) => c.from("financial_department_base_versions")
      .select("id,department_id,effective_month,revision,participates_in_base", { count: "exact" })
      .eq("church_id", church)
      .is("deleted_at", null)
      .order("effective_month", { ascending: false })
      .order("revision", { ascending: false })
      .order("id").range(from, to), row => row.id),
  ]);
  return {
    departments: departments.map((d) => ({
      id: d.id,
      name: d.name,
      status: d.status,
      baseVersions: versions
        .filter((v) => v.department_id === d.id)
        .map((v) => ({
          id: v.id,
          effectiveMonth: v.effective_month.slice(0, 7),
          revision: v.revision,
          participatesInBase: v.participates_in_base,
        })),
    })),
    categories: categories.map((v) => ({
      id: v.id,
      name: v.name,
      status: v.status,
      direction: v.category_type,
      departmentId: v.department_id,
      isTithe: v.is_tithe,
      isOffering: v.is_offering,
      requiresPerson: v.requires_member,
      informativeRole: v.informative_role as "NONE" | "TRANSFER" | "PREBEND",
    })),
    classifications: classifications.map((v) => ({
      id: v.id,
      name: v.name,
      status: v.status,
      roleId: v.role_id,
    })),
    paymentMethods: methods.map((v) => ({
      id: v.id,
      name: v.name,
      status: v.status,
      kind: v.method_type,
    })),
    cashboxes: boxes.map((v) => ({
      id: v.id,
      name: v.name,
      status: v.status,
      congregationId: v.congregation_id,
      kind: v.cashbox_type,
      openingDate: v.opening_date,
      openingCents: decimalToCents(v.opening_balance),
      balanceCents: decimalToCents(v.current_balance),
      paymentMethodIds: links
        .filter((l) => l.cashbox_id === v.id)
        .map((l) => l.payment_method_id),
      bankName: v.bank_name,
      agency: v.agency,
      accountNumber: v.account_number,
    })),
  };
}
export async function saveFinanceCatalog(
  context: FinanceContext,
  input: FinanceCatalogMutation,
): Promise<{ id: string }> {
  if (!context.capabilities.manageSettings) throw new Error("FORBIDDEN");
  const value = financeCatalogSchema.parse(input);
  if (value.congregationId !== context.congregationId)
    throw new Error("FORBIDDEN");
  const c = await createClient();
  const { data, error } = await c.rpc("save_finance_catalog", {
    p_church_id: context.churchId,
    p_payload: value,
  });
  if (error) throwFinanceDatabaseError(error);
  return data as { id: string };
}
