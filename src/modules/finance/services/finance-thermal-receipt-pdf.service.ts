import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFPage, type PDFFont } from "pdf-lib";
import sharp from "sharp";
import { APP_CONFIG } from "@/constants/app";
import { wrapReportText } from "../utils/finance-report-layout";
import type { ThermalReceipt } from "./finance-thermal-receipt";

const mm = 72 / 25.4;
const paper = 58 * mm, width = 48 * mm, margin = 5 * mm;
let fontFiles: Promise<Buffer[]> | undefined;

export async function createFinanceThermalPdf(data: ThermalReceipt, checkGlyphs?: true): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle("Comprovante");
  pdf.setCreator(APP_CONFIG.name);
  const files = await (fontFiles ??= Promise.all(["Rubik-400.ttf", "Rubik-600.ttf"].map(file =>
    readFile(path.join(process.cwd(), "public/fonts/credential", file)))));
  const [regular, bold] = await Promise.all(files.map(file => pdf.embedFont(file, { subset: true })));
  const draw: Array<(page: PDFPage) => void> = [];
  const coverage = checkGlyphs ? new Map([regular, bold].map(font =>
    [font, new Set(font.getCharacterSet())] as const)) : undefined;
  let y = 3 * mm;

  function text(value: string, size: number, font: PDFFont = regular, align: "left" | "center" | "right" = "left") {
    const measure = (s: string) => font.widthOfTextAtSize(s, size);
    for (const line of wrapReportText(value, width, measure)) {
      if (coverage) {
        const supported = coverage.get(font)!;
        for (const char of line) {
          if (!supported.has(char.codePointAt(0)!)) throw new Error("THERMAL_PDF_UNSUPPORTED_TEXT");
        }
      }
      const top = y;
      const free = width - measure(line);
      const x = margin + (align === "center" ? free / 2 : align === "right" ? free : 0);
      draw.push(page => page.drawText(line, { x, y: page.getHeight() - top - size, size, font }));
      y += size * 1.35;
      if (y + 3 * mm > 14400) throw new Error("THERMAL_PDF_TOO_LONG");
    }
  }

  function rule() {
    y += 5;
    const top = y;
    draw.push(page => {
      const lineY = page.getHeight() - top;
      page.drawLine({ start: { x: margin, y: lineY }, end: { x: margin + width, y: lineY }, thickness: 0.65, dashArray: [2, 2] });
    });
    y += 5;
  }

  function amountRow(label: string, value: string, size: number, font: PDFFont) {
    const top = y;
    const amountSize = Math.min(size, (width - 1) / font.widthOfTextAtSize(value, 1));
    const fits = bold.widthOfTextAtSize(label, size) + 6 + font.widthOfTextAtSize(value, amountSize) <= width;
    text(label, size, bold);
    const bottom = y;
    if (fits && !label.includes("\n")) y = top;
    text(value, amountSize, font, "right");
    y = Math.max(y, bottom);
  }

  if (data.logo) {
    try {
      const bytes = await sharp(Buffer.from(data.logo.split(",")[1], "base64"), { limitInputPixels: 16000000 })
        .resize(160, 160, { fit: "inside", withoutEnlargement: true }).flatten({ background: "white" }).greyscale().png().toBuffer();
      const logo = await pdf.embedPng(bytes);
      const size = logo.scaleToFit(14 * mm, 14 * mm);
      draw.push(page => page.drawImage(logo, { ...size, x: (paper - size.width) / 2, y: page.getHeight() - 3 * mm - size.height }));
      y += size.height + 4;
    } catch { /* The logo is optional. */ }
  }
  text(data.church, 8.5, bold, "center");
  text(data.unit, 8, bold, "center");
  text(data.title, 8.5, regular, "center");
  if (data.warning) {
    rule();
    text(data.warning, 12, bold, "center");
  }
  rule();
  text(data.person, 9, bold);
  text(data.date, 8.5);
  text(data.payment, 8.5);
  rule();
  for (const item of data.items) {
    amountRow(item.category, item.amount, 9, regular);
    text(item.detail, 7.5);
    y += 4;
  }
  rule();
  amountRow("Total", data.total, 13, bold);
  rule();
  for (const line of data.footer) {
    text(line, 8, regular, "center");
    y += 2;
  }
  const height = Math.ceil(y + 3 * mm);
  if (height > 14400) throw new Error("THERMAL_PDF_TOO_LONG");
  const page = pdf.addPage([paper, height]);
  for (const render of draw) render(page);
  return pdf.save();
}
