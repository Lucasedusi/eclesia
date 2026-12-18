import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, PDFFont, PDFPage } from "pdf-lib";
import ExcelJS from "exceljs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCongregationReportPdf } from "./congregation-report-pdf.service";
import { createCongregationReportWorkbook } from "./congregation-report-workbook.service";
import { congregationReportFixture } from "./congregation-report.fixtures";
vi.mock("server-only", () => ({}));
afterEach(() => vi.restoreAllMocks());
async function save(name: string, bytes: Uint8Array) { if (process.env.CONGREGATION_REPORT_QA_DIR) { await mkdir(process.env.CONGREGATION_REPORT_QA_DIR, { recursive: true }); await writeFile(path.join(process.env.CONGREGATION_REPORT_QA_DIR, name), bytes); } }
const combinations = Array.from({ length: 8 }, (_, mask) => ({ spouse: !!(mask & 1), phone: !!(mask & 2), address: !!(mask & 4) }));
it("mostra o total do ranking no PDF e como número na planilha", async () => {
  const data = congregationReportFixture();
  data.ranked = true;
  data.congregations = data.congregations.map(row => ({ ...row, memberCount: 327 }));
  const draw = vi.spyOn(PDFPage.prototype, "drawText");
  await createCongregationReportPdf(data);
  const text = draw.mock.calls.map(([value]) => value);
  expect(text).toContain("MEMBROS");
  expect(text).toContain("327");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await createCongregationReportWorkbook(data) as never);
  const sheet = workbook.worksheets[0];
  expect(sheet.getRow(6).getCell(3).value).toBe("Membros");
  expect(sheet.getRow(7).getCell(3).value).toBe(327);
});

describe("congregation report documents", () => {
  it.each(combinations)("renders only selected PDF and Excel fields %j", async (fields) => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const data = congregationReportFixture("simplified", fields);
    const bytes = await createCongregationReportPdf(data);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPage(0).getSize()).toEqual(fields.address ? { width: 841.89, height: 595.28 } : { width: 595.28, height: 841.89 });
    const text = drawn.mock.calls.map(([s]) => s).join(" ");
    expect(text).toContain("LISTA DE CONGREGAÇÕES");
    expect(text).toContain("Presidentes: Paulo e Ana");
    expect(text).not.toContain("Pastores:");
    expect(text).not.toContain(data.church.document!);
    expect(text).not.toContain(data.church.phone!);
    expect(text.includes("WHATSAPP")).toBe(fields.phone);
    expect(text).toContain("Regional São José");
    expect(text.includes("Maria de Souza")).toBe(fields.spouse);
    expect(text.includes("99999-8888")).toBe(fields.phone);
    expect(text.includes("Rua das Flores, 100 · Salão 2")).toBe(fields.address);
    const regional = drawn.mock.calls.find(([s]) => s === "Regional São José")!;
    const name = drawn.mock.calls.find(([s]) => s === "Congregação Central")!;
    expect(regional[1]!.size).toBeLessThan(name[1]!.size!);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await createCongregationReportWorkbook(data) as never);
    const headers = wb.worksheets[0].getRow(6).values as string[];
    expect(headers).toContain("Regional");
    expect(headers.includes("Cônjuge")).toBe(fields.spouse);
    expect(headers.includes("WhatsApp")).toBe(fields.phone);
    expect(headers.includes("Endereço")).toBe(fields.address);
    await save(`lista-${Number(fields.spouse)}${Number(fields.phone)}${Number(fields.address)}.pdf`, bytes);
  });
  it.each([[true, false], [false, true], [true, true]])("exports only the requested utility identifiers as literal text", async (energy, water) => {
    const data = congregationReportFixture();
    Object.assign(data.fields, { energy, water, spouse: true, address: true });
    Object.assign(data.congregations[0], { energy: "00123-X", water: "00084/9" });
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const bytes = await createCongregationReportPdf(data);
    await save(`contas-${energy}-${water}.pdf`, bytes);
    const text = drawn.mock.calls.map(([value]) => value).join(" ");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await createCongregationReportWorkbook(data) as never);
    const headers = workbook.worksheets[0].getRow(6).values as string[];
    expect(headers.includes("N˚ UC")).toBe(energy);
    const pdfLabels = drawn.mock.calls.map(([label]) => label);
    expect(pdfLabels.includes("N˚ UC")).toBe(energy);
    expect(pdfLabels.includes("Nº DA CONTA DE ÁGUA")).toBe(water);
    const row = workbook.worksheets[0].getRow(7);
    for (const [id, selected] of [["00123-X", energy], ["00084/9", water]] as const) {
      expect(text.includes(id)).toBe(selected);
      expect((row.values as string[]).includes(id)).toBe(selected);
    }
  });
  it("centers the institutional header and places local leadership before the address", async () => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const data = congregationReportFixture("individual");
    data.congregations[0].water = "00012-8";
    const bytes = await createCongregationReportPdf(data);
    const text = drawn.mock.calls.map(([s]) => s).join(" ");
    expect(text).not.toContain("CONTAS DE CONSUMO");
    expect(text).toContain("00012-8");
    expect(text).not.toContain("UNIDADE CONSUMIDORA");
    const lines = drawn.mock.calls.map(([value]) => value);
    const churchName = data.church.name.toLocaleUpperCase("pt-BR");
    expect(lines.slice(0, 2)).toEqual([churchName, "Presidentes: Paulo e Ana"]);
    const sections = ["CONGREGAÇÃO CENTRAL", "Regional São José", "LIDERANÇA E CONTATO", "DIRIGENTE",
      "João de Souza", "CÔNJUGE", "Maria de Souza", "WHATSAPP", "(11) 99999-8888", "ENDEREÇO",
      "Salão 2", "OBSERVAÇÃO", data.congregations[0].notes!];
    let previous = 1;
    for (const value of sections) {
      expect(lines.indexOf(value), value).toBeGreaterThan(previous);
      previous = lines.indexOf(value);
    }
    for (const label of ["E-MAIL", data.church.document!, data.church.phone!]) expect(text).not.toContain(label);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    const [church, presidents] = drawn.mock.calls;
    const top = church[1]!.y! + church[1]!.font!.heightAtSize(church[1]!.size!, { descender: false });
    const center = (top + presidents[1]!.y!) / 2;
    expect(center).toBeCloseTo(pdf.getPage(0).getHeight() - 94 / 2);
    await save("ficha.pdf", bytes);
  });
  it("omits empty complement/observation and handles a missing address", async () => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const data = congregationReportFixture("individual"); data.congregations[0].notes = ""; data.congregations[0].address = undefined;
    await createCongregationReportPdf(data);
    const text = drawn.mock.calls.map(([s]) => s).join(" ");
    expect(text).not.toContain("COMPLEMENTO"); expect(text).not.toContain("OBSERVAÇÃO"); expect(text).toContain("Não informado");
  });
  it("paginates dynamic columns and maintains all indices", async () => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const widths = vi.spyOn(PDFFont.prototype, "widthOfTextAtSize");
    const data = congregationReportFixture("simplified", { spouse: true, phone: true, address: true });
    data.congregations = Array.from({ length: 90 }, (_, i) => ({ ...data.congregations[0], name: `Congregação ${i + 1}` }));
    const bytes = await createCongregationReportPdf(data);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(2);
    const indices = drawn.mock.calls.filter(([s]) => /^\d+$/.test(s)).map(([s]) => Number(s));
    expect(indices).toEqual(Array.from({ length: 90 }, (_, i) => i + 1));
    expect(widths.mock.calls.filter(([text, size]) => text === "Regional São José" && size === 8)).toHaveLength(1);
    await save("lista-longa.pdf", bytes);
  });
  it.each(["individual", "simplified"] as const)("keeps long %s content within page bounds", async (kind) => {
    const drawn = vi.spyOn(PDFPage.prototype, "drawText");
    const data = congregationReportFixture(kind, { spouse: true, phone: true, address: true });
    data.congregations[0].notes = "Observação longa 🎉. ".repeat(500) + "FIM DA OBSERVAÇÃO";
    data.congregations[0].address!.full = "Endereço muito extenso ".repeat(300) + "FIM DO ENDEREÇO";
    const bytes = await createCongregationReportPdf(data);
    const text = drawn.mock.calls.map(([s]) => s).join(" ");
    expect(text).toContain(kind === "individual" ? "FIM DA OBSERVAÇÃO" : "FIM DO ENDEREÇO");
    const width = kind === "individual" ? 595.28 : 841.89;
    for (const [value, opts] of drawn.mock.calls) { expect(opts!.y, value).toBeGreaterThanOrEqual(20); expect(opts!.x! + opts!.font!.widthOfTextAtSize(value, opts!.size!), value).toBeLessThanOrEqual(width - 35); }
    await save(`${kind}-longo.pdf`, bytes);
  });
  it("streams the full export with numbering, text columns and printing preserved", async () => {
    const data = congregationReportFixture("simplified", { spouse: true, phone: true, address: true, energy: true, water: true });
    data.congregations = Array.from({ length: 1001 }, (_, i) => ({ ...data.congregations[0], water: `000${i}` }));
    const commit = vi.spyOn(ExcelJS.stream.xlsx.WorkbookWriter.prototype, "commit");
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await createCongregationReportWorkbook(data) as never);
    expect(commit).toHaveBeenCalledOnce();
    const sheet = book.worksheets[0];
    expect(sheet.pageSetup).toMatchObject({ printArea: "A1:I1007", printTitlesRow: "1:6", orientation: "landscape" });
    expect(sheet.autoFilter).toBe("A6:I1007");
    expect(sheet.views[0]).toMatchObject({ state: "frozen", ySplit: 6 });
    expect(sheet.getCell("A1007").value).toBe(1001);
    expect(sheet.getCell("I1007").value).toBe("0001000");
    expect(sheet.getCell("I1007").numFmt).toBe("@");
    expect(sheet.getCell("I1007").fill).toMatchObject({ fgColor: { argb: "FFF8F8F9" } });
  });
  it("keeps workbook values literal and handles empty exports", async () => {
    const data = congregationReportFixture(); data.congregations[0].name = '=HYPERLINK("https://example.invalid")';
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await createCongregationReportWorkbook(data) as never);
    expect(wb.worksheets[0].getCell("B7").type).toBe(ExcelJS.ValueType.String);
    expect(wb.worksheets[0].views[0]).toMatchObject({ state: "frozen", ySplit: 6 });
    await save("lista.xlsx", await createCongregationReportWorkbook(data));
    data.congregations = [];
    const pdf = await PDFDocument.load(await createCongregationReportPdf(data)); expect(pdf.getPageCount()).toBe(1);
    const empty = new ExcelJS.Workbook(); await empty.xlsx.load(await createCongregationReportWorkbook(data) as never);
    expect(empty.worksheets[0].getCell("A7").text).toContain("Nenhuma congregação");
  });
});
