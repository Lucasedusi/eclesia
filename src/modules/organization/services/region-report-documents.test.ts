import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, PDFPage } from "pdf-lib";
import ExcelJS from "exceljs";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRegionReportPdf } from "./region-report-pdf.service";
import { createRegionReportWorkbook } from "./region-report-workbook.service";
import { regionReportFixture } from "./region-report.fixtures";

vi.mock("server-only", () => ({}));
afterEach(() => vi.restoreAllMocks());

async function saveQa(name: string, bytes: Uint8Array) {
  const dir = process.env.REGION_REPORT_QA_DIR;
  if (dir) { await mkdir(dir, { recursive: true }); await writeFile(path.join(dir, name), bytes); }
}

it("mostra o total do ranking no PDF e como número na planilha", async () => {
  const data = regionReportFixture();
  data.ranked = true;
  data.regions = data.regions.map(row => ({ ...row, memberCount: 327 }));
  const draw = vi.spyOn(PDFPage.prototype, "drawText");
  await createRegionReportPdf(data);
  const text = draw.mock.calls.map(([value]) => value);
  expect(text).toContain("MEMBROS");
  expect(text).toContain("327");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await createRegionReportWorkbook(data) as never);
  const sheet = workbook.worksheets[0];
  expect(sheet.getRow(6).getCell(4).value).toBe("Membros");
  expect(sheet.getRow(7).getCell(4).value).toBe(327);
});

describe("regional report documents", () => {
  it.each(["simplified", "individual"] as const)("creates %s A4 PDF in the member sheet visual identity", async (kind) => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const input = regionReportFixture(kind);
    input.church.pastorNames = ["Paulo Silva", "Ana Silva"];
    const bytes = await createRegionReportPdf(input);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
    const text = drawn.mock.calls.map(([value]) => value).join(" ");
    expect(text).toContain("IGREJA EVANGÉLICA DE EXEMPLO");
    expect(text).toContain("Maria de Oliveira");
    expect(text).toContain("Página 1 de 1");
    expect(text).toContain("04/11/2026");
    expect(text).toContain("Eklesias");
    expect(text).toContain("Presidentes: Paulo Silva e Ana Silva");
    expect(text).not.toContain("Rua das Flores");
    expect(text).not.toContain("CNPJ:");
    expect(text).not.toContain("(11) 3333-4444");
    if (kind === "individual") {
      expect(text).toContain("Congregação Central");
      expect(text).not.toContain("FICHA DA REGIONAL");
      expect(text).not.toContain("CONGREGAÇÕES VINCULADAS");
      const name = drawn.mock.calls.find(([value]) => value === "REGIONAL SÃO JOSÉ")!;
      const count = drawn.mock.calls.find(([value]) => value === "2 congregações")!;
      expect(name).toBeDefined();
      expect(count).toBeDefined();
      expect(name[1]!.font).not.toBe(count[1]!.font);
      const coordinator = drawn.mock.calls.find(([value]) => value.includes("Coordenador: Maria de Oliveira"))!;
      expect(coordinator[1]!.y!).toBeGreaterThan(name[1]!.y!);
      expect(text).not.toContain("DESCRIÇÃO");
      expect(text).not.toContain(input.region!.description!);
      const table = drawn.mock.calls.find(([value]) => value === "CONGREGAÇÃO")!;
      expect(name[1]!.y! - count[1]!.y!).toBeLessThanOrEqual(24);
      expect(count[1]!.y! - table[1]!.y!).toBeGreaterThan(32);
      expect(text).not.toContain("Situação:");
      expect(text).not.toContain("Congregações: ativas e inativas");
    } else {
      expect(pdf.getTitle()).toBe("Lista de Regionais");
      expect(text).toContain("TELEFONE");
      expect(text).not.toContain("TELEFONE DO COORDENADOR");
      expect(text).not.toContain("Ativas e inativas");
    }
    expect(Buffer.from(bytes).toString("latin1")).toContain("/FontFile2");
    await saveQa(`${kind}.pdf`, bytes);
  });
  it.each(["simplified", "individual"] as const)("numbers %s rows across pages without losing final records", async (kind) => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const input = regionReportFixture(kind);
    if (kind === "simplified") input.regions = Array.from({ length: 90 }, (_, i) => ({ ...input.regions[0], name: `Regional de exemplo ${i + 1}` }));
    else input.congregations = Array.from({ length: 90 }, (_, i) => ({ ...input.congregations[0], name: `Congregação de exemplo ${i + 1}` }));
    const bytes = await createRegionReportPdf(input);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(2);
    const text = drawn.mock.calls.map(([value]) => value).join(" ");
    expect(text).toContain(`${kind === "simplified" ? "Regional" : "Congregação"} de exemplo 90`);
    expect(drawn.mock.calls.filter(([value]) => value === "Nº")).toHaveLength(pdf.getPageCount());
    const indices = drawn.mock.calls.filter(([value, options]) => /^\d+$/.test(value) && options?.x === 42).map(([value]) => Number(value));
    expect(indices).toEqual(Array.from({ length: 90 }, (_, i) => i + 1));
    await saveQa(`${kind}-numerada.pdf`, bytes);
  });
  it("omits descriptions and keeps long headers and cells within page boundaries", async () => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const input = regionReportFixture("individual");
    input.church.pastorNames = ["Presidente de nome longo ".repeat(5), "Cônjuge de nome longo ".repeat(5)];
    input.region!.coordinatorName = "Coordenador de nome extenso ".repeat(5);
    input.region!.description = "Descrição extensa da regional. ".repeat(450) + "FINAL DA DESCRIÇÃO";
    input.congregations[0].name = "Congregação de nome extenso ".repeat(180) + "FINAL DO NOME";
    input.congregations[0].pastorName = "Álvaro 🎉";
    input.scopeLabel = "Visão restrita: somente registros autorizados para o seu acesso.";
    const bytes = await createRegionReportPdf(input);
    const text = drawn.mock.calls.map(([value]) => value).join(" ");
    expect(text).not.toContain("FINAL DA DESCRIÇÃO");
    expect(text).toContain("FINAL DO NOME");
    expect(text).toContain("registros autorizados");
    for (const [value, opts] of drawn.mock.calls) {
      expect(opts?.y, value).toBeGreaterThanOrEqual(20);
      expect((opts?.x ?? 0) + opts!.font!.widthOfTextAtSize(value, opts!.size!), value).toBeLessThanOrEqual(560);
      expect(opts?.y, value).toBeLessThan(822);
    }
    await saveQa("ficha-longa.pdf", bytes);
  });
  it("displays empty lists and omits absent description", async () => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const input = regionReportFixture("individual"); input.region!.description = null; input.congregations = [];
    await createRegionReportPdf(input);
    const text = drawn.mock.calls.map(([value]) => value).join(" ");
    expect(text).toContain("Nenhuma congregação encontrada para este relatório.");
    expect(text).not.toContain("DESCRIÇÃO");
  });
  it("embeds the configured church logo", async () => {
    const input = regionReportFixture("individual");
    const png = await sharp({ create: { width: 100, height: 100, channels: 4, background: "#ddb33f" } }).png().toBuffer();
    input.church.logoDataUri = `data:image/png;base64,${png.toString("base64")}`;
    const bytes = await createRegionReportPdf(input);
    expect(Buffer.from(bytes).toString("latin1")).toContain("/Subtype /Image");
    await saveQa("ficha-logo.pdf", bytes);
  });
  it("exports a usable workbook with literal text contacts and native table controls", async () => {
    const input = regionReportFixture();
    input.regions[0].name = '=HYPERLINK("https://example.invalid")';
    const bytes = await createRegionReportWorkbook(input);
    const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(bytes as never);
    const sheet = workbook.getWorksheet("Regionais")!;
    expect(sheet.getCell("A7").value).toBe(input.regions[0].name);
    expect(sheet.getCell("A7").type).toBe(ExcelJS.ValueType.String);
    expect(sheet.getCell("C7").value).toBe("(11) 99999-8888");
    expect(sheet.getCell("C7").numFmt).toBe("@");
    expect(sheet.getCell("A6").value).toBe("Nome da regional");
    expect(sheet.autoFilter).toBeTruthy();
    expect(sheet.views[0]).toMatchObject({ state: "frozen", ySplit: 6 });
    expect(sheet.pageSetup.printTitlesRow).toBe("1:6");
    await saveQa("lista.xlsx", bytes);
  });
  it("streams rows with their styles and print settings through the last record", async () => {
    const data = regionReportFixture();
    data.regions = Array.from({ length: 1001 }, (_, i) => ({ ...data.regions[0], name: `Regional ${i}` }));
    const commit = vi.spyOn(ExcelJS.stream.xlsx.WorkbookWriter.prototype, "commit");
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await createRegionReportWorkbook(data) as never);
    expect(commit).toHaveBeenCalledOnce();
    const sheet = book.worksheets[0];
    expect(sheet.pageSetup.printArea).toBe("A1:C1007");
    expect(sheet.autoFilter).toBe("A6:C1007");
    expect(sheet.getCell("A1007").value).toBe("Regional 1000");
    expect(sheet.getCell("A1007").fill).toMatchObject({ fgColor: { argb: "FFF8F8F9" } });
    expect(sheet.getCell("C1007").numFmt).toBe("@");
  });
  it("keeps the workbook headers and empty state without records", async () => {
    const input = regionReportFixture(); input.regions = [];
    const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(await createRegionReportWorkbook(input) as never);
    expect(workbook.getWorksheet("Regionais")!.getCell("A7").text).toBe("Nenhuma regional encontrada para este relatório.");
  });
});
