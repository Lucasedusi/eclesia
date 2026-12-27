import { expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { extractText } from "unpdf";
import { createFinanceThermalPdf } from "./finance-thermal-receipt-pdf.service";
import { toThermalReceipt } from "./finance-thermal-receipt";
vi.mock("server-only", () => ({}));

const item = { transactionId: "private-id", categoryName: "Dízimo", departmentName: "Missões", classificationName: null, amountCents: 20000 };
const input = {
  id: "private-id", number: "private-number", revision: 1, direction: "INCOME" as const, status: "SUPERSEDED",
  churchName: "Igreja", congregationName: "Centro", churchDocument: null, congregationAddress: "Rua da Igreja",
  personName: "Exemplo", date: "2026-10-15", registeredAt: "2026-10-20T19:00:00Z", paymentMethodName: "Dinheiro",
  logoDataUri: "data:image/png;base64,AAAA", items: [item, { ...item, categoryName: "Oferta", amountCents: 5000 }], totalCents: 25000,
};

async function inspect(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes);
  const page = pdf.getPage(0);
  expect(page.getWidth()).toBeCloseTo(164.40945, 2);
  expect(pdf.getPageCount()).toBe(1);
  const { text } = await extractText(bytes.slice(), { mergePages: true });
  expect(text).not.toContain("private-");
  return { height: page.getHeight(), text: text.replace(/\s+/g, " ") };
}

it("fits the roll, keeps accents, marks a historical receipt and tolerates invalid logos", async () => {
  const { text } = await inspect(await createFinanceThermalPdf(toThermalReceipt(input)));
  for (const part of ["SUBSTITUÍDO", "15/10/2026 às 16:00", "Dízimo", "Missões", "Oferta", "250,00", "EKLESIAS"]) expect(text).toContain(part);
});

it("measures large totals, long words, logo and every item before drawing", async () => {
  const logo = await sharp({ create: { width: 80, height: 32, channels: 3, background: "black" } }).png().toBuffer();
  const short = await inspect(await createFinanceThermalPdf(toThermalReceipt(input)));
  const long = await inspect(await createFinanceThermalPdf(toThermalReceipt({
    ...input, personName: "Á".repeat(160), direction: "EXPENSE", status: "CANCELLED",
    logoDataUri: "data:image/png;base64," + logo.toString("base64"),
    items: Array.from({ length: 50 }, (_, i) => ({ ...item, categoryName: "Item " + (i + 1), amountCents: 999999999999 })),
    totalCents: 49999999999950,
  })));
  expect(long.height).toBeGreaterThan(short.height);
  for (const part of ["Item 1", "Item 50", "499.999.999.999,50", "CANCELADO", "Registro de saída", "EKLESIAS"]) expect(long.text).toContain(part);
});

it("only checks glyph coverage on request, including both regular and bold lines", async () => {
  const data = toThermalReceipt({ ...input, personName: "José da Conceição" });
  const pdf = await inspect(await createFinanceThermalPdf(data, true));
  expect(pdf.text).toContain("Conceição");
  for (const field of ["person", "payment"] as const) {
    const missing = { ...data, [field]: "Nome 🚀" };
    await expect(createFinanceThermalPdf(missing, true)).rejects.toThrow("THERMAL_PDF_UNSUPPORTED_TEXT");
    await expect(createFinanceThermalPdf(missing)).resolves.toBeInstanceOf(Uint8Array);
  }
});

it("refuses a PDF over the supported height instead of clipping", async () => {
  const data = toThermalReceipt({ ...input, items: Array(900).fill(item), totalCents: 18000000 });
  await expect(createFinanceThermalPdf(data)).rejects.toThrow("THERMAL_PDF_TOO_LONG");
});
