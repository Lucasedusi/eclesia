import "server-only";

import { PDFDocument, type PDFPage } from "pdf-lib";
import {
  CONTENT_BOTTOM, CONTENT_WIDTH, createChurchPdfAssets, createPdfTextWrapper, drawChurchHeader,
  drawChurchWatermark, finishChurchPdf, PAGE_HEIGHT, PAGE_MARGIN, PAGE_WIDTH, PDF_COLORS,
} from "@/lib/pdf/church-document";
import type { ReportChurchIdentity } from "@/modules/organization/types/region-report.types";
import { ASSET_CATEGORIES } from "../constants/assets";
import { assetCharacteristics, assetTotal, fieldLabel } from "../utils/asset-fields";
import { formatAssetAmount, formatAssetNumber } from "../utils/asset-format";
import type { AssetRecord } from "./asset.service";

type AssetSheet = { record: AssetRecord; church: ReportChurchIdentity; headquarters: string; issuedAt: string };
type Field = [label: string, value: string];

export async function createAssetPdf({ record, church, headquarters, issuedAt }: AssetSheet) {
  const v = record.values;
  const code = formatAssetNumber(record.assetNumber);
  const total = assetTotal(v.unit_value, v.quantity);
  if (!v.category || !total) throw new Error("INVALID_ASSET");
  const document = await PDFDocument.create();
  const assets = await createChurchPdfAssets(document, church.logoDataUri, church.pdfLogoPng);
  const { regular, bold } = assets;
  const { navy, muted, paper, border, gold } = PDF_COLORS;
  const wrap = createPdfTextWrapper();
  let page!: PDFPage;
  let top = 0;

  function draw(text: string, x: number, offset: number, size: number, font = regular, color = navy) {
    if (text) page.drawText(text, { x, y: PAGE_HEIGHT - top - offset - size, font, size, color });
  }

  function newPage() {
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    drawChurchWatermark(page, assets);
    top = drawChurchHeader(page, { ...church, name: church.name.replace(/\s+/g, " ") }, assets, {
      detailLines: [headquarters.replace(/\s+/g, " ")], verticalAlign: "center",
    }) + 30;
    draw("FICHA PATRIMONIAL", PAGE_MARGIN, 0, 10, bold);
    draw("Uso interno", PAGE_MARGIN + 116, 0, 10, regular, muted);
    draw(code, PAGE_WIDTH - PAGE_MARGIN - bold.widthOfTextAtSize(code, 11), 0, 11, bold);
    top += 24;
  }

  function heading(title: string, minHeight: number) {
    if (top + 30 + minHeight > CONTENT_BOTTOM) newPage();
    page.drawRectangle({ x: PAGE_MARGIN, y: PAGE_HEIGHT - top - 14, width: 3, height: 13, color: gold });
    draw(title, PAGE_MARGIN + 10, 0, 12, bold);
    top += 26;
  }

  function fields(title: string, rows: Field[][]) {
    rows.forEach((row, index) => {
      const width = CONTENT_WIDTH / row.length;
      const cells = row.map(([label, value]) => ({
        label, lines: wrap(value.replace(/\s+/g, " "), regular, 11, width - 13),
      }));
      const height = 32 + Math.max(...cells.map(cell => cell.lines.length)) * 15;
      if (index === 0 || top + height > CONTENT_BOTTOM) heading(title, height);
      cells.forEach(({ label, lines }, i) => {
        const left = PAGE_MARGIN + width * i;
        draw(label, left, 0, 9, regular, muted);
        lines.forEach((line, n) => draw(line, left, 15 + n * 15, 11));
      });
      top += height;
      const y = PAGE_HEIGHT - top + 8;
      page.drawLine({ start: { x: PAGE_MARGIN, y }, end: { x: PAGE_WIDTH - PAGE_MARGIN, y }, color: border, thickness: 0.5 });
    });
    top += 12;
  }

  newPage();
  for (const line of wrap(v.name.replace(/\s+/g, " "), bold, 19, CONTENT_WIDTH)) {
    draw(line, PAGE_MARGIN, 0, 19, bold);
    top += 24;
  }
  top += 15;
  const summary: Field[] = [
    ["Quantidade", Number(v.quantity).toLocaleString("pt-BR")],
    ["Valor unitário", "R$ " + v.unit_value],
    [v.is_estimated ? "Valor total estimado" : "Valor total", formatAssetAmount(total).replace(/\s/g, " ")],
  ];
  const widths = [108, 173, CONTENT_WIDTH - 281];
  page.drawRectangle({ x: PAGE_MARGIN, y: PAGE_HEIGHT - top - 62, width: CONTENT_WIDTH, height: 62, color: paper });
  let x = PAGE_MARGIN;
  summary.forEach(([label, value], index) => {
    draw(label, x + 12, 11, 9, regular, muted);
    const size = Math.min(14, 14 * (widths[index] - 24) / bold.widthOfTextAtSize(value, 14));
    draw(value, x + 12, 28, size, bold);
    x += widths[index];
  });
  top += 85;

  const identity: Field[] = [["Categoria", ASSET_CATEGORIES[v.category]]];
  if (v.acquired_on) identity.push(["Data de aquisição", v.acquired_on.split("-").reverse().join("/")]);
  fields("Identificação", [identity, [[fieldLabel("location", v), v.location || "Não informado"]]]);
  const specifics = assetCharacteristics(v).map<Field>(key => [fieldLabel(key, v), String(v[key])]);
  const rows: Field[][] = [];
  for (let i = 0; i < specifics.length; i += 2) rows.push(specifics.slice(i, i + 2));
  if (rows.length) fields("Características", rows);

  if (v.notes) {
    const lines = wrap(v.notes.replace(/\n{3,}/g, "\n\n"), regular, 11, CONTENT_WIDTH);
    heading("Observações", Math.min(lines.length, 2) * 16);
    for (const line of lines) {
      if (top + 16 > CONTENT_BOTTOM) {
        newPage();
        heading("Observações (continuação)", 16);
      }
      draw(line, PAGE_MARGIN, 0, 11);
      top += 16;
    }
  }
  return finishChurchPdf(document, regular, issuedAt, "Ficha patrimonial " + code);
}
