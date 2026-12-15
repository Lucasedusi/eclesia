import { describe, expect, it } from "vitest";
import { newEntryState } from "./finance-entry-session";
import { entryStepIssue } from "./finance-entry-steps";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";

const active = { status: "ACTIVE", name: "Exemplo" };
const catalogs: FinanceEntryCatalogs = {
  cashboxes: [{ ...active, id: "box", kind: "BANK", paymentMethodIds: ["pix"] }],
  paymentMethods: [{ ...active, id: "pix", kind: "PIX" }],
  categories: [
    {
      ...active,
      id: "category",
      direction: "INCOME",
      isTithe: true,
      departmentId: "dep",
      isOffering: false,
      requiresPerson: true,
      informativeRole: "NONE",
    },
  ],
  departments: [{ ...active, id: "dep" }],
  classifications: [{ ...active, id: "class", roleId: null }],
};
const entry = {
  ...newEntryState("2026-12-15"),
  contributor: { kind: "UNREGISTERED" as const, name: "Exemplo" },
  cashboxId: "box",
  paymentMethodId: "pix",
  amount: "10,25",
  categoryId: "category",
  departmentId: "dep",
  titheClassificationId: "class",
};
const issue = (patch: Partial<typeof entry>) =>
  entryStepIssue({ ...entry, ...patch }, catalogs, "INCOME")?.field;

describe("mobile manual entry", () => {
  it("validates one step at a time and checks every step before review", () => {
    expect(entryStepIssue({ ...entry, amount: "" }, catalogs, "INCOME", 1)).toBeNull();
    expect(issue({})).toBeUndefined();
    expect(issue({ contributor: { kind: "UNREGISTERED", name: " x " } })).toBe("contributor");
    expect(issue({ date: "2026-02-30" })).toBe("date");
    expect(issue({ referenceMonth: "2026-13" })).toBe("referenceMonth");
    expect(issue({ cashboxId: "" })).toBe("cashboxId");
    expect(issue({ paymentMethodId: "another" })).toBe("paymentMethodId");
    for (const amount of ["", "0,00", "-1", "1,234", "99999999999999999"])
      expect(issue({ amount })).toBe("amount");
    expect(issue({ categoryId: "" })).toBe("categoryId");
    expect(issue({ departmentId: "" })).toBe("departmentId");
    expect(issue({ titheClassificationId: "" })).toBe("titheClassificationId");
  });

  it("rechecks dependent fields after editing identity or direction", () => {
    expect(
      entryStepIssue({ ...entry, contributor: { kind: "COLLECTIVE" } }, catalogs, "INCOME"),
    ).toMatchObject({ step: 3, field: "categoryId" });
    expect(entryStepIssue(entry, catalogs, "EXPENSE")?.field).toBe("categoryId");
    expect(entryStepIssue({ ...entry, contributor: null }, catalogs, "INCOME")?.step).toBe(1);
  });

  it("validates payment references and active options on the second step of each entry", () => {
    expect(entryStepIssue(entry, catalogs, "INCOME", 2)).toBeNull();
    const required = {
      ...catalogs,
      paymentMethods: [{ ...catalogs.paymentMethods[0], requiresReference: true }],
    };
    expect(entryStepIssue(entry, required, "EXPENSE", 2)?.field).toBe("paymentReference");
    expect(entryStepIssue({ ...entry, paymentReference: "  " }, required, "INCOME", 2)?.field).toBe(
      "paymentReference",
    );
    expect(entryStepIssue({ ...entry, paymentReference: "123" }, required, "INCOME", 2)).toBeNull();
    expect(entryStepIssue(entry, { ...catalogs, cashboxes: [] }, "INCOME", 2)?.field).toBe("cashboxId");
    expect(
      entryStepIssue(entry, {
        ...catalogs,
        paymentMethods: [{ ...catalogs.paymentMethods[0], status: "INACTIVE" }],
      }, "EXPENSE", 2)?.field,
    ).toBe("paymentMethodId");
  });
});
