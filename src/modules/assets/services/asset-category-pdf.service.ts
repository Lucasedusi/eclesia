import "server-only";

import { PDFDocument, type PDFPage } from "pdf-lib";
import {
  CONTENT_BOTTOM, CONTENT_WIDTH, createChurchPdfAssets, createPdfTextWrapper, drawChurchHeader,
  drawChurchWatermark, finishChurchPdf, PAGE_HEIGHT, PAGE_MARGIN, PAGE_WIDTH, PDF_COLORS,
} from "@/lib/pdf/church-document";
import { formatAssetAmount, formatAssetNumber } from "../utils/asset-format";
import type { AssetReport } from "./asset-export.service";

const number = new Intl.NumberFormat("pt-BR");
const money = (amount: string) => formatAssetAmount(amount).replace(/\s/g, " ");

export async function createAssetCategoryPdf(report: AssetReport) {
  const { church, items, category } = report;
  const document = await PDFDocument.create();
  const assets = await createChurchPdfAssets(document, church.logoDataUri, church.pdfLogoPng);
  const { regular, bold } = assets;
  const { navy, white, muted, border, paper, gold } = PDF_COLORS;
  const wrap = createPdfTextWrapper();
  const right = PAGE_WIDTH - PAGE_MARGIN;
  const nameX = PAGE_MARGIN + 10, locationX = PAGE_MARGIN + 187, quantityX = right - 132;
  let page!: PDFPage;
  let top = 0;

  function text(value: string, x: number, offset: number, size: number, font = regular, color = navy) {
    page.drawText(value, { x, y: PAGE_HEIGHT - top - offset - size, font, size, color });
  }

  function aligned(value: string, x: number, width: number, size: number, font = bold, color = navy) {
    const scale = Math.min(1, width / font.widthOfTextAtSize(value, size));
    text(value, x - font.widthOfTextAtSize(value, size * scale), 8, size * scale, font, color);
  }

  function band(height: number, color: typeof navy) {
    page.drawRectangle({ x: PAGE_MARGIN, y: PAGE_HEIGHT - top - height, width: CONTENT_WIDTH, height, color });
  }

  function startPage() {
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    drawChurchWatermark(page, assets);
    top = drawChurchHeader(page, { ...church, name: church.name.replace(/\s+/g, " ") }, assets) + 24;
    text("PATRIMÔNIO DA CATEDRAL", PAGE_MARGIN, 0, 9, bold, muted);
    aligned("Uso interno", right, 120, 9, regular, muted);
    top += 15;
    text(category, PAGE_MARGIN, 0, 19, bold);
    top += 35;
    if (document.getPageCount() === 1) {
      band(52, paper);
      const summary = [
        ["Cadastros", number.format(items.length), 0],
        ["Unidades", number.format(report.units), 105],
        [report.hasEstimates ? "Valor total · Inclui estimativas" : "Valor total", money(report.amount), 252],
      ] as const;
      for (const [title, value, x] of summary) {
        text(title, nameX + x, 7, 9, regular, muted);
        const width = x === 252 ? CONTENT_WIDTH - x - 20 : x === 0 ? 85 : 127;
        text(value, nameX + x, 23, Math.min(13, 13 * width / bold.widthOfTextAtSize(value, 13)), bold);
      }
      top += 65;
    }
    band(26, navy);
    text("Bem e código", nameX, 8, 9, bold, white);
    text("Local", locationX, 8, 9, bold, white);
    aligned("Qtd.", quantityX, 46, 9, bold, white);
    aligned("Valor total", right - 10, 112, 9, bold, white);
    top += 26;
    band(2, gold);
    top += 2;
  }

  startPage();
  for (const item of items) {
    const name = wrap(item.name.replace(/\s+/g, " "), bold, 10, locationX - nameX - 12);
    const location = wrap((item.location || "Não informado").replace(/\s+/g, " "), regular, 9, quantityX - locationX - 65);
    const height = 16 + 13 * Math.max(name.length + 1, location.length);
    if (top + height > CONTENT_BOTTOM) startPage();
    name.forEach((line, i) => text(line, nameX, 8 + 13 * i, 10, bold));
    text(formatAssetNumber(item.assetNumber), nameX, 9 + 13 * name.length, 8, regular, muted);
    location.forEach((line, i) => text(line, locationX, 8 + 13 * i, 9, regular, muted));
    aligned(number.format(item.quantity), quantityX, 55, 9, regular);
    aligned(money(item.amount), right - 10, 112, 10);
    if (item.isEstimated) {
      const label = "Estimado";
      text(label, right - 10 - regular.widthOfTextAtSize(label, 8), 22, 8, regular, muted);
    }
    top += height;
    const y = PAGE_HEIGHT - top;
    page.drawLine({ start: { x: PAGE_MARGIN, y }, end: { x: right, y }, thickness: 0.5, color: border });
  }
  return finishChurchPdf(document, regular, report.issuedAt, "Patrimônio da Catedral · " + category);
}
