import { afterEach, expect, it, vi } from "vitest";
import { parseMoneyInput, percentageCents, sumCents, MAX_AMOUNT_CENTS } from "@/modules/finance/utils/finance-money";
import { maskCurrencyInput } from "@/modules/finance/utils/finance-money-mask";
import { renderMemberThermalStatement } from "./member-thermal-statement-html";
import { PDFDocument, PDFPage } from "pdf-lib";
import ExcelJS from "exceljs";
import { mkdir, writeFile } from "node:fs/promises";
import {
  createMemberFinancialPdf,
  createMemberFinancialWorkbook,
} from "./member-financial-documents.service";
import type { MemberFinancialDocument } from "../types/member-finance.types";
import { PDF_COLORS } from "@/lib/pdf/church-document";
vi.mock("server-only", () => ({}));
afterEach(() => vi.restoreAllMocks());
const data: MemberFinancialDocument = {
  issuedAt: "2026-11-09T12:00:00Z",
  church: {
    name: "Campo de Teste",
    pastorNames: ["Paulo", "Ana"],
    logoDataUri: null,
    address: "",
    phone: "",
    document: "",
  },
  member: { id: "m", name: "MARIA DE SOUZA", code: "001", congregationName: "Congregação de Teste" },
  period: "01/11/2026 a 30/11/2026",
  category: null,
  summary: {
    incomeCents: 10000,
    expenseCents: 0,
    cancelledCents: 10000,
    pendingCents: 0,
  },
  items: [
    {
      id: "1",
      transactionNumber: null,
      transactionType: "INCOME",
      description: '=HYPERLINK("teste")',
      amount: 100,
      transactionDate: "2026-11-01",
      status: "CONFIRMED",
      category: "Dízimo",
      paymentMethod: "Pix",
    },
  ],
};
it("creates a paginated branded PDF with translated labels, readable names and complete long descriptions", async () => {
  const draw = vi.spyOn(PDFPage.prototype, "drawText");
  const input = {
    ...data,
    items: Array.from({ length: 40 }, (_, i) => ({
      ...data.items[0],
      id: String(i),
      description:
        i === 20
          ? "Descrição longa ".repeat(100) + "FIM DO TEXTO"
          : data.items[0].description,
    })),
  };
  const bytes = await createMemberFinancialPdf(input);
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPageCount()).toBeGreaterThan(1);
  const text = draw.mock.calls.map(([t]) => t).join(" ");
  for (const value of [
    "Maria de Souza",
    "Presidentes: Paulo e Ana",
    "Eklesias",
    "Confirmado",
    "FIM DO TEXTO",
    "Cancelados",
  ])
    expect(text).toContain(value);
  expect(text).not.toContain("CONFIRMED");
  for (const [text, o] of draw.mock.calls) {
    expect(o!.y).toBeGreaterThanOrEqual(20);
    expect(
      o!.x! + o!.font!.widthOfTextAtSize(text, o!.size!),
    ).toBeLessThanOrEqual(841.89 - 30);
  }
  if (process.env.MEMBER_REPORT_QA_DIR) {
    await mkdir(process.env.MEMBER_REPORT_QA_DIR, { recursive: true });
    await writeFile(
      `${process.env.MEMBER_REPORT_QA_DIR}/financeiro-membro.pdf`,
      bytes,
    );
  }
});
it("exports literal descriptions, numeric money and all rows to Excel", async () => {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load((await createMemberFinancialWorkbook(data)) as never);
  const sheet = book.worksheets[0];
  expect(sheet.getCell("D8").value).toBe(data.items[0].description);
  expect(sheet.getCell("G8").value).toBe(100);
  expect(sheet.getCell("F8").value).toBe("Confirmado");
  expect(sheet.getCell("G8").numFmt).toContain("0.00");
});

it("identifies the selected category in PDF and Excel even with no transactions", async () => {
  const input = { ...data, items: [], category: "Ofertas missionárias" };
  const draw = vi.spyOn(PDFPage.prototype, "drawText");
  await createMemberFinancialPdf(input);
  expect(draw.mock.calls.map(([text]) => text).join(" ")).toContain(
    "Categoria: Ofertas missionárias",
  );
  const book = new ExcelJS.Workbook();
  await book.xlsx.load((await createMemberFinancialWorkbook(input)) as never);
  expect(book.worksheets[0].getCell("A4").value).toContain(
    "Categoria: Ofertas missionárias",
  );
  expect(book.worksheets[0].getRow(7).values).toContain("Valor");
});

it("centers the short header, aligns the summary and emphasizes amounts and expenses", async () => {
  const draw = vi.spyOn(PDFPage.prototype, "drawText");
  const input = {
    ...data,
    period: "Todo o período",
    summary: {
      incomeCents: 249200,
      expenseCents: 12000,
      cancelledCents: 3500,
      pendingCents: 0,
    },
    items: Array.from({ length: 10 }, (_, i) => ({
      ...data.items[0],
      id: String(i),
      transactionType: i % 2 ? "EXPENSE" : "INCOME",
      amount: i % 2 ? 120 : 249.2,
      category: i % 2 ? "Assistência" : "Dízimo",
      description: i % 2 ? "Auxílio ao membro" : "Contribuição do membro",
    })),
  };
  const bytes = await createMemberFinancialPdf(input);
  const calls = draw.mock.calls;
  const text = calls.map(([t]) => t).join(" ");
  expect(text).not.toMatch(
    /Todo o período|Entradas confirmadas|Saídas confirmadas/,
  );
  const count = calls.find(([t]) => t === "10 lançamento(s)")![1]!;
  const total = calls.find(([t]) => t === "Entradas: ")![1]!;
  expect(total.y).toBe(count.y);
  expect(total.x).toBeGreaterThan(count.x! + 100);
  const money = calls.filter(([t]) => t.startsWith("R$"));
  expect(money.length).toBe(14);
  expect(money.every(([, o]) => o!.font === count.font)).toBe(true);
  const expenses = calls.filter(
    ([t, o]) =>
      t === "Saída" || (t.includes("120,00") && o!.color === PDF_COLORS.danger),
  );
  expect(expenses).toHaveLength(10);
  expect(expenses.every(([, o]) => o!.color === PDF_COLORS.danger)).toBe(true);
  const name = calls.find(([t]) => t === "CAMPO DE TESTE")![1]!;
  const presidents = calls.find(([t]) => t === "Presidentes: Paulo e Ana")![1]!;
  const topPadding =
    595.28 -
    name.y! -
    name.font!.heightAtSize(name.size!, { descender: false });
  const bottomPadding = presidents.y! - (595.28 - 94);
  expect(Math.abs(topPadding - bottomPadding)).toBeLessThan(1);
  for (const [t, o] of calls) {
    expect(o!.x! + o!.font!.widthOfTextAtSize(t, o!.size!)).toBeLessThanOrEqual(
      841.89 - 30,
    );
  }
  if (process.env.MEMBER_REPORT_QA_DIR) {
    await mkdir(process.env.MEMBER_REPORT_QA_DIR, { recursive: true });
    await writeFile(
      `${process.env.MEMBER_REPORT_QA_DIR}/financeiro-resumo.pdf`,
      bytes,
    );
  }
});

it("keeps all 501 numeric amounts and literal descriptions beyond the first data batch", async () => {
  const items = Array.from({ length: 501 }, (_, i) => ({
    ...data.items[0], id: String(i), amount: (i + 1) / 100, description: `=TESTE(${i})`,
  }));
  const book = new ExcelJS.Workbook();
  await book.xlsx.load((await createMemberFinancialWorkbook({
    ...data, items, summary: { ...data.summary, incomeCents: 125751, cancelledCents: 0 },
  })) as never);
  const sheet = book.worksheets[0];
  expect(sheet.rowCount).toBe(508);
  expect(items.map((_, i) => sheet.getCell(i + 8, 7).value)).toEqual(items.map(i => i.amount));
  expect(sheet.getCell("D508").value).toBe("=TESTE(500)");
  expect(sheet.getCell("G508").numFmt).toContain("0.00");
});

it("preserves cent, limit and rounded percentage from the form through PDF, Excel and thermal statements", async () => {
  const amounts = ["1", "999999999999", String(percentageCents(105, "10"))]
    .map(digits => parseMoneyInput(maskCurrencyInput(digits)));
  expect(amounts).toEqual([1, MAX_AMOUNT_CENTS, 11]);
  const incomeCents = sumCents(...amounts);
  const input = {
    ...data,
    items: amounts.map((cents, index) => ({ ...data.items[0], id: String(index), amount: cents / 100 })),
    summary: { ...data.summary, incomeCents, cancelledCents: 0 },
  };
  const draw = vi.spyOn(PDFPage.prototype, "drawText");
  await createMemberFinancialPdf(input);
  const pdf = draw.mock.calls.map(([text]) => text).join(" ").replace(/\s/g, "");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load((await createMemberFinancialWorkbook(input)) as never);
  const sheet = workbook.worksheets[0];
  expect(amounts.map((_, i) => sheet.getCell("G" + (8 + i)).value)).toEqual([0.01, 9999999999.99, 0.11]);
  for (const width of [58, 80] as const) {
    const thermal = renderMemberThermalStatement({
      churchName: data.church.name, logoDataUri: null, congregationName: null,
      memberName: data.member.name, period: data.period, category: null, issuedAt: data.issuedAt,
      totalCents: incomeCents,
      items: amounts.map(amountCents => ({ amountCents, category: "Oferta", date: "2026-11-01" })),
    }, width).replace(/\s/g, "");
    for (const value of ["0,01", "9.999.999.999,99", "0,11", "10.000.000.000,11"]) {
      expect(pdf).toContain(value);
      expect(thermal).toContain(value);
    }
  }
});
