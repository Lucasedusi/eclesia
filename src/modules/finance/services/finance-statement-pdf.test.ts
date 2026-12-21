import { mkdir, writeFile } from "node:fs/promises";
import { PDFDocument, PDFPage } from "pdf-lib";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FinanceContext } from "../types/finance.types";
import { getFinanceStatementReport } from "./finance-statement.service";
import { createFinanceReportPdf } from "./finance-report-pdf.service";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  from: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  gt: vi.fn().mockReturnThis(),
  is: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
  identity: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db }));
vi.mock("./finance-report.service", () => ({ loadFinanceReportIdentity: db.identity }));

const context = {
  churchId: "20000000-0000-4000-8000-000000000001",
  congregationId: "30000000-0000-4000-8000-000000000002",
  capabilities: { view: true, generateStatement: false },
} as FinanceContext;
const id = "40000000-0000-4000-8000-000000000003";
const saved = {
  id,
  month: "2026-10",
  revision: 3,
  createdAt: "2026-11-03T14:00:00+00:00",
  createdByName: "Ana Exemplo",
  congregationName: "Congregação Esperança",
  stale: true,
  totalIncomeCents: 1800000,
  eligibleIncomeCents: 1500000,
  excludedIncomeCents: 300000,
  grossPrebendCents: 500000,
  prebendDeductionCents: 50000,
  netPastorCents: 450000,
  cathedralTotalCents: 502500,
  departments: [
    { name: "Tesouraria", participatesInBase: true, incomeCents: 1500000 },
    { name: "Missões", participatesInBase: false, incomeCents: 300000 },
  ],
  items: [
    {
      name: "Repasse", role: "DISTRIBUTION", destination: "CATHEDRAL",
      calculation: "ELIGIBLE_INCOME_PERCENT", percentage: "30",
      baseCents: 1500000, calculatedCents: 450000,
    },
    {
      name: "Prebenda", role: "GROSS_PREBEND", destination: "LOCAL_PASTOR",
      calculation: "ELIGIBLE_INCOME_PERCENT", percentage: "35",
      baseCents: 1500000, capCents: 500000, uncappedCents: 525000,
      capApplied: true, calculatedCents: 500000,
    },
    {
      name: "Dízimo da prebenda", role: "PREBEND_DEDUCTION", destination: "CATHEDRAL",
      calculation: "GROSS_PREBEND_PERCENT", percentage: "10",
      baseCents: 500000, calculatedCents: 50000,
    },
    {
      name: "Sistema", role: "DISTRIBUTION", destination: "CATHEDRAL",
      calculation: "FIXED", amountCents: 2500, baseCents: 0, calculatedCents: 2500,
    },
  ],
  sources: [{ id, revision: 1 }],
};
beforeEach(() => {
  vi.clearAllMocks();
  db.maybeSingle.mockResolvedValue({ data: { id }, error: null });
  db.rpc.mockResolvedValue({ data: saved, error: null });
  db.identity.mockResolvedValue({
    church: { name: "Igreja de Exemplo", city: "Porangatu / GO", document: null, logoDataUri: null },
    congregationName: "Nome alterado",
    congregationAddress: "Rua das Flores, 120 · Centro",
  });
});
afterEach(() => vi.restoreAllMocks());

it("requires view permission and a non-deleted version in the active church and unit", async () => {
  await expect(getFinanceStatementReport({
    ...context, capabilities: { ...context.capabilities, view: false },
  }, id)).rejects.toThrow("FORBIDDEN");
  expect(db.from).not.toHaveBeenCalled();
  db.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
  await expect(getFinanceStatementReport(context, id)).rejects.toThrow("FORBIDDEN");
  expect(db.from).toHaveBeenCalledWith("report_delivery_versions");
  expect(db.eq.mock.calls).toEqual([
    ["church_id", context.churchId], ["congregation_id", context.congregationId], ["id", id],
  ]);
  expect(db.is).toHaveBeenCalledWith("deleted_at", null);
  expect(db.rpc).not.toHaveBeenCalled();
  expect(db.identity).not.toHaveBeenCalled();
});

it.each([{ id: context.churchId }, { netPastorCents: null }, { revision: 0 }])(
  "rejects mismatched or invalid saved data %j",
  async (changes) => {
    db.rpc.mockResolvedValueOnce({ data: { ...saved, ...changes }, error: null });
    await expect(getFinanceStatementReport(context, id)).rejects.toThrow("UNAVAILABLE");
    expect(db.identity).not.toHaveBeenCalled();
  },
);

it("preserves legacy statements that predate caps and named authors", async () => {
  const older = {
    ...saved,
    createdByName: undefined,
    items: saved.items.map((item) => item.role === "GROSS_PREBEND"
      ? { ...item, capApplied: undefined, capCents: undefined, uncappedCents: undefined }
      : item),
  };
  db.rpc.mockResolvedValueOnce({ data: older, error: null });
  const report = await getFinanceStatementReport(context, id);
  expect(report.items[1].capCents).toBeUndefined();
  expect(report.items[1].calculatedCents).toBe(500000);
  expect(report.createdByName).toBeUndefined();
  expect(report.netPastorCents).toBe(450000);
});

it("prints the saved version, including its original unit, rules, cap and distribution", async () => {
  const report = await getFinanceStatementReport(context, id);
  expect(db.identity).toHaveBeenCalledWith(context, { congregationName: saved.congregationName });
  expect(db.rpc.mock.calls).toEqual([
    ["get_finance_statement", { p_church_id: context.churchId, p_version_id: id }],
  ]);
  expect(db.gt).toHaveBeenCalledWith("revision", 3);
  expect(db.eq.mock.calls.slice(-3)).toEqual([
    ["church_id", context.churchId], ["congregation_id", context.congregationId], ["month", "2026-10-01"],
  ]);
  expect(db.is).toHaveBeenCalledTimes(2);
  expect(report).not.toHaveProperty("sources");
  const draw = vi.spyOn(PDFPage.prototype, "drawText");
  const bytes = await createFinanceReportPdf(report);
  const document = await PDFDocument.load(bytes);
  expect(document.getPageCount()).toBe(1);
  expect(document.getAuthor()).toBe("Igreja de Exemplo");
  const text = draw.mock.calls.map(([line]) => line).join(" ").replace(/\s+/g, " ");
  for (const value of [
    "DEMONSTRATIVO FINANCEIRO", "Congregação Esperança", "outubro de 2026",
    "Versão 3 · Substituída", "03/11/2026", "Ana Exemplo", "valores originais",
    "R$ 18.000,00", "R$ 15.000,00", "R$ 3.000,00", "Missões Fora da base",
    "Repasse", "30%", "Valor fixo", "Teto aplicado", "R$ 5.250,00", "Dízimo da prebenda",
    "PREBENDA LÍQUIDA DO PASTOR R$ 4.500,00", "TOTAL A ENTREGAR À CATEDRAL R$ 5.025,00",
    "não comprova pagamento", "Página 1 de 1",
  ]) expect(text).toContain(value);
  expect(text).not.toMatch(/Nome alterado|Total distribuído|Restante da distribuição|NaN|undefined/);
  if (process.env.REPORT_PDF_QA) {
    await mkdir("tmp/pdfs", { recursive: true });
    await writeFile("tmp/pdfs/demonstrativo.pdf", bytes);
  }
});

it("paginates without clipping long names or losing departments, calculations or totals", async () => {
  db.maybeSingle.mockResolvedValueOnce({ data: { id } }).mockResolvedValueOnce({ data: null });
  const report = await getFinanceStatementReport(context, id);
  expect(report.superseded).toBe(false);
  const draw = vi.spyOn(PDFPage.prototype, "drawText");
  const bytes = await createFinanceReportPdf({
    ...report,
    departments: Array.from({ length: 45 }, (_, i) => ({
      ...report.departments[0], name: `Departamento ${i + 1}`,
    })),
    items: Array.from({ length: 40 }, (_, i) => ({
      ...report.items[3], name: `Item ${i + 1} ${"contribuição ".repeat(7)}`,
    })),
  });
  const count = (await PDFDocument.load(bytes)).getPageCount();
  expect(count).toBeGreaterThan(2);
  const text = draw.mock.calls.map(([line]) => line).join(" ");
  for (const value of [
    "Versão 3 · Desatualizada", "Departamento 45", "Item 40", "TOTAL A ENTREGAR À CATEDRAL",
    "Entradas por departamento · continuação", "Como os valores foram calculados · continuação",
    `Página ${count} de ${count}`,
  ]) expect(text).toContain(value);
  for (const [line, o] of draw.mock.calls) {
    expect(o!.y).toBeGreaterThanOrEqual(20);
    expect(o!.x! + o!.font!.widthOfTextAtSize(line, o!.size!)).toBeLessThanOrEqual(562);
  }
  if (process.env.REPORT_PDF_QA) {
    await mkdir("tmp/pdfs", { recursive: true });
    await writeFile("tmp/pdfs/demonstrativo-longo.pdf", bytes);
  }
});
