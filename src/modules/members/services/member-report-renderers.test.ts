import { afterEach, describe, expect, it, vi } from "vitest";
import { PDFDocument, PDFPage, PngEmbedder } from "pdf-lib";
import ExcelJS from "exceljs";
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getMemberReportColumns, MEMBER_ROLE_REPORT_COLUMNS } from "../constants/member-report-fields";
import type { MemberReportDocument, MemberRoleReportDocument } from "../types/member-report.types";
import { createMemberReportPdf } from "./member-report-pdf.service";
import { createMemberSheetPdf } from "./member-sheet-pdf.service";
import { memberSheetFixture } from "./member-sheet.fixtures";
import { createMemberReportWorkbook } from "./member-report-workbook.service";
import { createPdfTextWrapper, wrapPdfText } from "@/lib/pdf/church-document";
import type { PDFFont } from "pdf-lib";
vi.mock("server-only", () => ({}));
const access = { viewRoles: true, viewSensitiveIdentity: true };
function fixture(custom = false): MemberReportDocument {
  return { kind: custom ? "custom" : "simplified", issuedAt: "2026-11-06T15:00:00Z", church: { name: "Igreja de Teste", logoDataUri: null, address: "Rua de Teste, 10", phone: "", document: "", pastorNames: ["Paulo de Teste", "Ana de Teste"] }, scopeLabel: "", filters: ["Membros não arquivados"],
    columns: getMemberReportColumns(custom ? { kind: "custom", fields: ["birth_date", "cpf", "full_address", "notes"] } : { kind: "simplified" }, access),
    rows: [{ id: "1", values: { member_code: "00001", full_name: "=HYPERLINK(\"teste\")", congregation: "Central", whatsapp: "(11) 99999-8888", role: "Diaconisa", birth_date: "10/02/1990", cpf: "000.000.001-91", full_address: "Rua com nome extenso, 0001 · Bairro de Teste · Goiânia / GO", notes: "Observação geral de teste." } }],
  };
}
afterEach(() => vi.restoreAllMocks());
async function saveQa(name: string, bytes: Uint8Array) {
  const directory = process.env.MEMBER_REPORT_QA_DIR;
  if (directory) { await mkdir(directory, { recursive: true }); await writeFile(path.join(directory, name), bytes); }
}
describe("member report files", () => {
  it("writes numeric role tables in Excel and repeats the congregation on continued PDF pages", async () => {
    const { church, issuedAt } = fixture();
    const data: MemberRoleReportDocument = {
      kind: "roles", columns: MEMBER_ROLE_REPORT_COLUMNS, church, issuedAt, memberCount: 40,
      filters: ["Situação: Ativo"], scopeLabel: "",
      sections: [{ title: "Congregação Central", rows: [
        ...Array.from({ length: 40 }, (_, i) => ({
          order: i + 1, role: i === 0 ? "=1+1" : `Cargo ${i + 1}`, quantity: 1, percentage: .025,
        })),
        { order: null, role: "Total", quantity: 40, percentage: 1 },
      ] }],
    };
    const draw = vi.spyOn(PDFPage.prototype, "drawText");
    const bytes = await createMemberReportPdf(data);
    const pages = (await PDFDocument.load(bytes)).getPageCount();
    expect(pages).toBeGreaterThan(1);
    const text = draw.mock.calls.map(([line]) => line);
    for (const title of ["Congregação Central", "PERCENTUAL"]) {
      expect(text.filter(line => line === title)).toHaveLength(pages);
    }
    expect(text).toEqual(expect.arrayContaining(["CARGOS POR CONGREGAÇÃO", "40 pessoas", "2,50%", "Total", "100,00%"]));
    await saveQa("cargos-por-congregacao.pdf", bytes);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await createMemberReportWorkbook(data) as unknown as ExcelJS.Buffer);
    const sheet = book.worksheets[0];
    expect(sheet.getRow(6).values).toEqual([undefined, "Nº", "Cargo", "Qtd", "Percentual"]);
    expect(sheet.getCell("A7").value).toBe("Congregação Central");
    expect(sheet.getRow(8).values).toEqual([undefined, 1, "=1+1", 1, .025]);
    expect(sheet.getCell("B8").type).toBe(ExcelJS.ValueType.String);
    expect(sheet.getCell("D8").numFmt).toBe("0.00%");
    expect(sheet.getCell("B48").value).toBe("Total");
    expect(sheet.getCell("C48").value).toBe(40);
    expect(sheet.getCell("D48").value).toBe(1);
    expect(sheet.pageSetup.printArea).toBe("A1:D48");
  });

  it("shows the empty state for a role filter without matches", async () => {
    const { church, issuedAt } = fixture();
    const data: MemberRoleReportDocument = {
      kind: "roles", columns: MEMBER_ROLE_REPORT_COLUMNS, church, issuedAt,
      scopeLabel: "", filters: [], sections: [], memberCount: 0,
    };
    const draw = vi.spyOn(PDFPage.prototype, "drawText");
    await createMemberReportPdf(data);
    expect(draw.mock.calls.some(([text]) => text.includes("Nenhuma pessoa encontrada"))).toBe(true);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await createMemberReportWorkbook(data) as unknown as ExcelJS.Buffer);
    expect(book.worksheets[0].getCell("A7").value).toContain("Nenhuma pessoa encontrada");
  });
  it("reuses short text widths per document, font and size while preserving long words and line breaks", () => {
    const measure = vi.fn((text: string, size: number) => text.length * size);
    const font = { getCharacterSet: () => Array.from({ length: 256 }, (_, i) => i), widthOfTextAtSize: measure } as unknown as PDFFont;
    const wrap = createPdfTextWrapper();
    const text = "Ação por\nCongregação → Centro";
    const expected = wrapPdfText(text, font, 10, 55);
    expect(wrap(text, font, 10, 55)).toEqual(expected);
    measure.mockClear();
    expect(wrap(text, font, 10, 55)).toEqual(expected);
    expect(measure).not.toHaveBeenCalled();
    wrap(text, font, 11, 55);
    expect(measure).toHaveBeenCalled();
    measure.mockClear();
    createPdfTextWrapper()(text, font, 10, 55);
    expect(measure).toHaveBeenCalled();
  });
  it("embeds the prepared logo in a member PDF", async () => {
    const data = fixture();
    data.church.pdfLogoPng = await sharp({ create: { width: 100, height: 75, channels: 4, background: "#458abc" } }).png().toBuffer();
    const images = vi.spyOn(PDFPage.prototype, "drawImage");
    await createMemberReportPdf(data);
    expect(images.mock.calls.some(([, options]) => options?.opacity === 0.05)).toBe(true);
  });
  it("reuses only the approved logo across PDFs and isolates each church, image version and document", async () => {
    const prepare = vi.spyOn(PngEmbedder, "for");
    const images = vi.spyOn(PDFPage.prototype, "drawImage");
    const logo = await sharp({ create: { width: 140, height: 70, channels: 4, background: "#458abc80" } }).png().toBuffer();
    const report = fixture();
    report.church.pdfLogoPng = logo;
    const sheet = memberSheetFixture();
    sheet.church.pdfLogoPng = Uint8Array.from(logo);
    const files = await Promise.all([createMemberReportPdf(report, "church-a"), createMemberSheetPdf(sheet, "church-a")]);
    expect(prepare).toHaveBeenCalledOnce();
    for (const file of files) expect((await PDFDocument.load(file)).getPageCount()).toBeGreaterThan(0);
    const documents = new Set(images.mock.calls.map(([image]) => image.doc));
    expect(documents.size).toBe(2);
    for (const [i, [image]] of images.mock.calls.entries()) {
      expect(image.doc).toBe((images.mock.instances[i] as PDFPage).doc);
      expect(image.doc.context.lookup(image.ref)).toBeDefined();
    }
    images.mockClear();
    await createMemberReportPdf(fixture(), "church-a");
    expect(images).not.toHaveBeenCalled();
    await createMemberReportPdf(report, "church-b");
    expect(prepare).toHaveBeenCalledTimes(2);
    report.church.pdfLogoPng = await sharp(logo).resize(80, 60).png().toBuffer();
    await createMemberReportPdf(report, "church-a");
    expect(prepare).toHaveBeenCalledTimes(3);
    expect(images.mock.calls.at(-1)?.[0].width).toBe(80);
  });
  it("recovers from logo preparation errors and evicts old images from the bounded cache", async () => {
    const data = fixture();
    data.church.pdfLogoPng = await sharp({ create: { width: 60, height: 30, channels: 3, background: "#0a294f" } }).png().toBuffer();
    const prepare = vi.spyOn(PngEmbedder, "for").mockRejectedValueOnce(new Error("unavailable"));
    const draw = vi.spyOn(PDFPage.prototype, "drawImage");
    await createMemberReportPdf(data, "retry");
    expect(draw).toHaveBeenCalled();
    prepare.mockClear();
    await createMemberReportPdf(data, "retry");
    await createMemberReportPdf(data, "retry");
    expect(prepare).toHaveBeenCalledOnce();
    for (let i = 0; i < 4; i++) await createMemberReportPdf(data, `other-${i}`);
    await createMemberReportPdf(data, "retry");
    expect(prepare).toHaveBeenCalledTimes(6);
  });
  it("writes rows incrementally and retains printing, filters, styles and the last record", async () => {
    const data = fixture(true);
    data.rows = Array.from({ length: 501 }, (_, i) => ({ id: String(i), values: { ...data.rows[0].values, member_code: String(i).padStart(6, "0") } }));
    const commit = vi.spyOn(ExcelJS.stream.xlsx.WorkbookWriter.prototype, "commit");
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await createMemberReportWorkbook(data) as unknown as ExcelJS.Buffer);
    expect(commit).toHaveBeenCalledOnce();
    const sheet = book.worksheets[0];
    expect(sheet.pageSetup.printTitlesRow).toBe("1:6");
    expect(sheet.pageSetup.printArea).toBe("A1:F507");
    expect(sheet.autoFilter).toBe("A6:F507");
    expect(sheet.getCell("A507").value).toBe("000500");
    expect(sheet.getCell("A507").fill).toMatchObject({ fgColor: { argb: "FFF8F8F9" } });
  });
  it("uses the concise header and formats personal names only in the PDF", async () => {
    const data=fixture();data.rows[0].values.full_name="MARIA DE SOUZA";
    const draw=vi.spyOn(PDFPage.prototype,"drawText");await createMemberReportPdf(data);
    const text=draw.mock.calls.map(([t])=>t).join(" ");
    expect(text).toContain("Maria de Souza");expect(text).toContain("Presidentes: Paulo de Teste e Ana de Teste");
    expect(text).not.toContain("Membros não arquivados");expect(data.rows[0].values.full_name).toBe("MARIA DE SOUZA");
  });
  it("keeps the matrícula heading, CPF and phone on one line", async () => {
    const draw = vi.spyOn(PDFPage.prototype, "drawText");
    await createMemberReportPdf(fixture());
    expect(draw.mock.calls.map(([text]) => text)).toContain("MATRÍCULA");
    expect(draw.mock.calls.map(([text]) => text)).toContain("(11) 99999-8888");
    draw.mockClear(); await createMemberReportPdf(fixture(true));
    expect(draw.mock.calls.map(([text]) => text)).toContain("000.000.001-91");
    expect(draw.mock.calls.map(([text]) => text)).toContain("MATRÍCULA");
  });
  it.each([false, true])("preserves a centered proportional watermark on every page, custom=%s", async (custom) => {
    const draw = vi.spyOn(PDFPage.prototype, "drawImage"), data = fixture(custom);
    const logo = await sharp(Buffer.from('<svg width="600" height="400"><ellipse cx="300" cy="200" rx="280" ry="180" fill="#153f70"/><path d="M280 70h40v100h100v40H320v120h-40V210H180v-40h100z" fill="#dfb53d"/></svg>')).png().toBuffer();
    data.church.logoDataUri = `data:image/png;base64,${logo.toString("base64")}`;
    data.rows = Array.from({ length: 35 }, (_, i) => ({ id: String(i), values: { ...data.rows[0].values, full_name: `Membro de Teste ${i + 1}` } }));
    const bytes = await createMemberReportPdf(data), pdf = await PDFDocument.load(bytes);
    const marks = draw.mock.calls.flatMap(([, options], i) => options?.opacity === .05 ? [{ options, page: draw.mock.instances[i] as PDFPage }] : []);
    expect(marks).toHaveLength(pdf.getPageCount());
    for (const { options, page } of marks) { expect(options.width! / options.height!).toBeCloseTo(1.5); expect(options.x! + options.width! / 2).toBeCloseTo(page.getWidth() / 2); expect(options.y! + options.height! / 2).toBeCloseTo(page.getHeight() / 2); }
    await saveQa(custom ? "personalizada-marca-dagua.pdf" : "simplificada-marca-dagua.pdf", bytes);
  });
  it("exports normally when the logo is invalid", async () => {
    const data = fixture(); data.church.logoDataUri = "data:image/png;base64,aW52YWxpZA==";
    expect((await PDFDocument.load(await createMemberReportPdf(data))).getPageCount()).toBe(1);
  });
  it("keeps text literal, leading zeros, useful dates, filters and frozen headers in Excel", async () => {
    const data = fixture(true), workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await createMemberReportWorkbook(data) as unknown as ExcelJS.Buffer);
    const sheet = workbook.worksheets[0];
    expect(sheet.getRow(6).values).toEqual([undefined, ...data.columns.map((c) => c.label)]);
    expect(sheet.getCell("A7").value).toBe("00001"); expect(sheet.getCell("A7").numFmt).toBe("@");
    expect(sheet.getCell("B7").value).toBe('=HYPERLINK("teste")'); expect(sheet.getCell("B7").type).toBe(ExcelJS.ValueType.String);
    expect(sheet.getCell("C7").value).toEqual(new Date("1990-02-10T00:00:00Z")); expect(sheet.getCell("C7").numFmt).toBe("dd/mm/yyyy");
    expect(sheet.getCell("D7").value).toBe("000.000.001-91");
    expect(sheet.views[0]).toMatchObject({ state: "frozen", ySplit: 6 }); expect(sheet.autoFilter).toBe("A6:F7");
  });
  it("keeps all 47 complete columns, alternating fills and independent date and text formats", async () => {
    const columns = getMemberReportColumns({ kind: "complete" }, access);
    const values = Object.fromEntries(columns.map((c) => [c.key, c.format === "date" ? "29/02/2024" : `000-${c.key}`]));
    const book = new ExcelJS.Workbook();
    const bytes = await createMemberReportWorkbook({
      ...fixture(), kind: "complete", columns,
      rows: [{ id: "1", values }, { id: "2", values: { member_code: "00002", birth_date: "sem data" } }, { id: "3", values }],
    });
    await book.xlsx.load(bytes as unknown as ExcelJS.Buffer);
    const sheet = book.worksheets[0];
    expect(sheet.columnCount).toBe(47);
    expect(sheet.autoFilter).toBe("A6:AU9");
    expect(sheet.getRow(6).values).toEqual([undefined, ...columns.map((c) => c.label)]);
    for (const [i, column] of columns.entries()) {
      for (const r of [7, 9]) {
        const cell = sheet.getCell(r, i + 1);
        expect(cell.value).toEqual(column.format === "date" ? new Date("2024-02-29T00:00:00Z") : values[column.key]);
        expect(cell.numFmt).toBe(column.format === "date" ? "dd/mm/yyyy" : "@");
        expect(cell.fill).toMatchObject({ fgColor: { argb: "FFF8F8F9" } });
        expect(cell.alignment).toMatchObject({ vertical: "middle", wrapText: true });
      }
      const second = sheet.getCell(8, i + 1);
      expect(second.numFmt).toBe("@");
      expect(second.fill).not.toMatchObject({ fgColor: { argb: "FFF8F8F9" } });
      expect(second.value).toBe(column.key === "birth_date" ? "sem data" : column.key === "member_code" ? "00002" : null);
    }
  });
  it("renders portrait simplified PDF and landscape custom PDF with all rows and repeated pastoral headers", async () => {
    const draw = vi.spyOn(PDFPage.prototype, "drawText"), data = fixture();
    const portrait = await PDFDocument.load(await createMemberReportPdf(data)); expect(portrait.getPage(0).getWidth()).toBeLessThan(portrait.getPage(0).getHeight());
    draw.mockClear(); const custom = fixture(true);
    custom.rows = Array.from({ length: 70 }, (_, i) => ({ id: String(i), values: { ...custom.rows[0].values, full_name: `Membro ${i}`, notes: i === 30 ? "Observação extensa. ".repeat(650) + "FIM_NOTA" : "Nota breve." } }));
    const bytes = await createMemberReportPdf(custom), pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(3); expect(pdf.getPage(0).getWidth()).toBeGreaterThan(pdf.getPage(0).getHeight());
    const strings = draw.mock.calls.map(([text]) => text).join(" "); expect(strings).toContain("FIM_NOTA"); expect(strings).toContain("Membro 69");
    expect(draw.mock.calls.filter(([text]) => text.includes("Paulo de Teste"))).toHaveLength(pdf.getPageCount());
    for (const [text, opts] of draw.mock.calls) { expect(opts?.y).toBeGreaterThanOrEqual(20); expect(opts?.x).toBeGreaterThanOrEqual(30); expect(opts!.x! + opts!.font!.widthOfTextAtSize(text, opts!.size!)).toBeLessThanOrEqual(841.89 - 30); }
    await saveQa("personalizada-texto-longo.pdf", bytes);
  });
  it("renders an explicit empty state without a fake member", async () => {
    const data = fixture(); data.rows = [];
    const draw = vi.spyOn(PDFPage.prototype, "drawText"); await createMemberReportPdf(data);
    expect(draw.mock.calls.some(([text]) => text.includes("Nenhum membro encontrado"))).toBe(true);
    const book = new ExcelJS.Workbook(); await book.xlsx.load(await createMemberReportWorkbook(data) as unknown as ExcelJS.Buffer);
    expect(book.worksheets[0].getCell("A7").value).toContain("Nenhum membro encontrado");
  });
});
