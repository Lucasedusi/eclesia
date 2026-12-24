import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import ExcelJS from "exceljs";
import { extractText } from "unpdf";
import { expect, it, vi } from "vitest";
import { createAssetCategoryPdf } from "./asset-category-pdf.service";
import { createAssetCategoryWorkbook } from "./asset-category-workbook.service";
import type { AssetReport } from "./asset-export.service";

vi.mock("server-only", () => ({}));

const report: AssetReport = {
  category: "Imóveis", issuedAt: "2026-12-23T18:15:00.000Z", units: 3, amount: "1460500.50", hasEstimates: true,
  church: { name: "Igreja de Exemplo", logoDataUri: null, phone: "", document: "", address: "" },
  items: [
    { assetNumber: "1", name: "Casa pastoral", location: "Rua das Flores, 120", quantity: 1, amount: "520000.00", isEstimated: false },
    { assetNumber: "3", name: "Centro de convivência", location: "Praça das Artes, 45", quantity: 1, amount: "685500.50", isEstimated: true },
    { assetNumber: "9", name: "Sala comercial", location: "Avenida Central, 210, sala 4", quantity: 1, amount: "255000.00", isEstimated: false },
  ],
};

async function saveSample(name: string, bytes: Uint8Array) {
  const dir = process.env.ASSET_PDF_QA_DIR;
  if (dir) {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, name), bytes);
  }
}

it("identifica a categoria, a Catedral, o total e os valores estimados no PDF", async () => {
  const bytes = await createAssetCategoryPdf(report);
  const { text, totalPages } = await extractText(bytes.slice(), { mergePages: true });
  expect(totalPages).toBe(1);
  for (const value of ["PATRIMÔNIO DA CATEDRAL", "Imóveis", "1.460.500,50", "Inclui estimativas",
    "PAT-000003", "Centro de convivência", "Estimado", "Página 1 de 1"]) expect(text).toContain(value);
  await saveSample("imoveis.pdf", bytes);
});

it("repete os cabeçalhos e imprime cada código uma vez, inclusive com textos longos", async () => {
  const items = Array.from({ length: 45 }, (_, i) => ({
    ...report.items[0], assetNumber: String(i + 1), amount: "0.01",
    ...(i === 12 ? { name: "M".repeat(160), location: "W".repeat(300) } : {}),
  }));
  const bytes = await createAssetCategoryPdf({ ...report, items, units: 45, amount: "0.45", hasEstimates: false });
  expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(2);
  const { text } = await extractText(bytes.slice());
  for (const page of text) {
    expect(page).toContain("Imóveis");
    expect(page).toContain("Bem e código");
    expect(page).toMatch(/PAT-\d+/);
  }
  const codes = text.join(" ").match(/PAT-\d+/g);
  expect(codes).toHaveLength(45);
  expect(new Set(codes).size).toBe(45);
  await saveSample("paginacao.pdf", bytes);
});

it("preserva células literais, valores em reais e a precisão acima do limite do Excel", async () => {
  const book = new ExcelJS.Workbook();
  const bytes = await createAssetCategoryWorkbook(report);
  await book.xlsx.load(new Uint8Array(bytes).buffer);
  const sheet = book.worksheets[0];
  expect(sheet.getCell("A2").value).toContain("Imóveis");
  expect(sheet.getCell("A5").value).toContain("1.460.500,50");
  expect(sheet.getCell("E8").value).toBe(685500.5);
  expect(sheet.getCell("E8").numFmt).toContain("R$");
  expect(sheet.getCell("F8").value).toBe("Sim");
  expect(sheet.rowCount).toBe(9);
  await saveSample("imoveis.xlsx", bytes);
  const big = await createAssetCategoryWorkbook({ ...report, items: [
    { ...report.items[0], name: "=1+1", amount: "9999999999999999.99" },
  ] });
  await book.xlsx.load(new Uint8Array(big).buffer);
  expect(book.worksheets[0].getCell("B7").value).toBe("=1+1");
  expect(book.worksheets[0].getCell("E7").value).toContain("9.999.999.999.999.999,99");
});
