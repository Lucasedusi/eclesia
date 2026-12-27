import "server-only";
import sharp from "sharp";
import { wrapReportText } from "../utils/finance-report-layout";
import type { ThermalReceipt } from "./finance-thermal-receipt";

// PC860, bytes 80–FF. Keep the mapping local to avoid a platform-dependent encoder.
const highChars = "ÇüéâãàÁçêÊèÍÔìÃÂÉÀÈôõòÚùÌÕÜ¢£Ù₧ÓáíóúñÑªº¿Ò¬½¼¡«»"
  + "░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀"
  + "αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0";
const columns = 31; // Font A on 384 dots, one column reserved to avoid auto-wrap.
const esc = 0x1b, gs = 0x1d, lf = 0x0a;
const unsupported = "THERMAL_ESCPOS_UNSUPPORTED_TEXT";

function normalize(value: string) {
  return value.normalize("NFC").replace(/\r\n?/g, "\n")
    .replace(/\p{Cc}/gu, c => c === "\n" ? c : " ")
    .replace(/[\u00a0\u202f]/g, " ").replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"').replace(/[–—]/g, "-");
}

// Only this encoder handles data fields. Printer instructions and raster bytes
// are constructed separately, never parsed out of a string supplied by a user.
function encodeLine(line: string) {
  const bytes = Buffer.alloc(line.length + 1);
  for (let i = 0; i < line.length; i++) {
    const code = line.charCodeAt(i);
    if (code >= 32 && code <= 126) bytes[i] = code;
    else {
      const index = highChars.indexOf(line[i]);
      if (index === -1) throw new Error(unsupported);
      bytes[i] = 128 + index;
    }
  }
  bytes[line.length] = lf;
  return bytes;
}

async function rasterLogo(uri: string) {
  try {
    const image = Buffer.from(uri.split(",")[1], "base64");
    const pixels = await sharp(image, { limitInputPixels: 16_000_000, pages: 1 })
      .resize(96, 96, { fit: "contain", background: "white" })
      .flatten({ background: "white" }).greyscale().raw().toBuffer();
    if (pixels.length !== 96 * 96) return;
    const raster = Buffer.alloc(12 * 96);
    for (let i = 0; i < pixels.length; i++) {
      if (pixels[i] < 160) raster[i >> 3] |= 0x80 >> (i & 7);
    }
    if (raster.some(byte => byte !== 0)) return raster;
  } catch {
    // An unreadable optional logo must not prevent printing the receipt.
  }
}

export async function createFinanceThermalEscpos(data: ThermalReceipt): Promise<Uint8Array> {
  const chunks: Buffer[] = [];
  const command = (...bytes: number[]) => chunks.push(Buffer.from(bytes));
  let centered = false, bold = false, enlarged = false;
  function style(center = false, strong = false, large = false) {
    if (center !== centered) command(esc, 0x61, Number(center));
    if (strong !== bold) command(esc, 0x45, Number(strong));
    if (large !== enlarged) command(gs, 0x21, large ? 0x11 : 0);
    centered = center;
    bold = strong;
    enlarged = large;
  }
  function line(value: string) {
    if (value.length * (enlarged ? 2 : 1) > columns) throw new Error(unsupported);
    chunks.push(encodeLine(value));
  }
  function text(value: string) {
    for (const row of wrapReportText(normalize(value), columns, s => s.length)) line(row);
  }
  function rule() {
    style(true);
    line("-".repeat(30));
  }
  function amount(label: string, value: string, total = false) {
    const left = normalize(label).trim();
    const right = normalize(value).replace(/\s+/g, " ").trim();
    const combined = left + " " + right;
    if (total && combined.length <= columns) {
      style(true, true, combined.length * 2 <= columns);
      line(combined);
    } else {
      style(false, true);
      if (!left.includes("\n") && combined.length <= columns) {
        line(left.padEnd(columns - right.length) + right);
      } else {
        text(left);
        line(right.padStart(columns));
      }
    }
  }

  command(esc, 0x40);
  const logo = data.logo && await rasterLogo(data.logo);
  if (logo) {
    style(true);
    command(gs, 0x76, 0x30, 0, 12, 0, 96, 0);
    chunks.push(logo);
  }
  command(esc, 0x74, 3);
  style(true, true);
  text(data.church);
  text(data.unit);
  style(true);
  text(data.title);
  if (data.warning) {
    rule();
    style(true, true);
    text(data.warning);
  }
  rule();
  style(false, true);
  text(data.person);
  style();
  text(data.date);
  text(data.payment);
  rule();
  for (const item of data.items) {
    amount(item.category, item.amount);
    style();
    if (item.detail) text(item.detail);
  }
  rule();
  amount("TOTAL", data.total, true);
  rule();
  for (const footer of data.footer) text(footer);
  style();
  command(esc, 0x74, 0, lf, lf, lf);
  return Buffer.concat(chunks);
}
