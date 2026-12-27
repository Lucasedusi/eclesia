import sharp from "sharp";
import { expect, it, vi } from "vitest";
import { toThermalReceipt } from "./finance-thermal-receipt";
import { createFinanceThermalEscpos } from "./finance-thermal-receipt-escpos.service";
vi.mock("server-only", () => ({}));

const receipt = toThermalReceipt({
  id: "private-id", number: "private-number", revision: 1, direction: "INCOME", status: "ISSUED",
  churchName: "Igreja", congregationName: "Sede", churchDocument: null, congregationAddress: null,
  personName: "Exemplo", date: "2026-12-24", registeredAt: "2026-12-24T18:34:00Z", paymentMethodName: "Pix",
  logoDataUri: null, totalCents: 12345,
  items: [
    { transactionId: "1", categoryName: "Dízimo", departmentName: "Missões", classificationName: "Sede", amountCents: 10000 },
    { transactionId: "2", categoryName: "Oferta", departmentName: "Centro", classificationName: null, amountCents: 2345 },
  ],
});

// Read a strict subset of ESC/POS, skipping the raster payload by its declared size.
function inspect(bytes: Uint8Array) {
  const data = Buffer.from(bytes);
  expect(data.subarray(0, 2).toString("hex")).toBe("1b40");
  expect(data.subarray(-6).toString("hex")).toBe("1b74000a0a0a");
  const rows: string[] = [], images: Buffer[] = [];
  let width = 1, bold = false, page = 0, align = 0;
  for (let pos = 2; pos < data.length;) {
    if (data[pos] === 10) { pos++; continue; }
    if (data[pos] === 27 || data[pos] === 29) {
      const key = data.readUInt16BE(pos);
      const value = data[pos + 2];
      if (key === 0x1d76) {
        expect(align).toBe(1);
        expect(data.subarray(pos, pos + 8).toString("hex")).toBe("1d7630000c006000");
        images.push(data.subarray(pos + 8, pos + 8 + 1152));
        pos += 8 + 1152;
        continue;
      }
      if (key === 0x1b74 && [0, 3].includes(value)) page = value;
      else if (key === 0x1b61 && [0, 1].includes(value)) align = value;
      else if (key === 0x1b45 && [0, 1].includes(value)) bold = !!value;
      else if (key === 0x1d21 && [0, 17].includes(value)) width = value ? 2 : 1;
      else throw new Error("Unexpected command at " + pos);
      pos += 3;
      continue;
    }
    const end = data.indexOf(10, pos);
    expect(end).toBeGreaterThan(pos);
    expect(page).toBe(3);
    const line = data.subarray(pos, end);
    expect(line.every(b => b >= 32 && b !== 127)).toBe(true);
    expect(line.length * width).toBeLessThanOrEqual(31);
    const text = line.toString("latin1");
    if (text.startsWith("TOTAL R$ 123,45")) expect([bold, width]).toEqual([true, 2]);
    rows.push(text);
    pos = end + 1;
  }
  expect([width, bold, align, page]).toEqual([1, false, 0, 0]);
  expect(rows.at(-1)).toBe("EKLESIAS");
  return { rows, images, text: rows.join("\n") };
}

it("prints the grouped R$ 123,45 receipt with original time, CP860 and exact values", async () => {
  const { text, images } = inspect(await createFinanceThermalEscpos(receipt));
  expect(images).toHaveLength(0);
  for (const line of ["Igreja", "Sede", "Exemplo", "24/12/2026 \x85s 15:34", "Pagamento: Pix",
    "D\xa1zimo", "R$ 100,00", "Miss\x94es \xfa Sede", "Oferta", "R$ 23,45", "TOTAL R$ 123,45"])
    expect(text).toContain(line);
  expect(text).not.toContain("private");
});

it.each(["CANCELADO", "SUBSTITUÍDO"] as const)("emphasizes %s before the person", async warning => {
  const { rows } = inspect(await createFinanceThermalEscpos({
    ...receipt, warning, title: "Comprovante de saída", person: "Não informado",
  }));
  expect(rows.indexOf(warning.replace("Í", "\x8b"))).toBeGreaterThan(rows.indexOf("Comprovante de sa\xa1da"));
  expect(rows.indexOf(warning.replace("Í", "\x8b"))).toBeLessThan(rows.indexOf("N\x84o informado"));
});

it("keeps long words, large amounts, decomposed accents and all items", async () => {
  const amount = "R$\u202f1.234.567.890,10";
  const { text, rows } = inspect(await createFinanceThermalEscpos({
    ...receipt, person: "Contribuic\u0327a\u0303o coletiva",
    items: [{ category: "Z".repeat(1000), detail: "A\nB", amount }, ...receipt.items],
    total: "R$\u00a01.234.568.013,55",
  }));
  expect(text).toContain("Contribui\x87\x84o coletiva");
  expect(text.match(/Z/g)).toHaveLength(1000);
  expect(text).toContain("A\nB");
  expect(rows.map(r => r.trim())).toContain("R$ 1.234.567.890,10");
  expect(text).toContain("Oferta");
  expect(text).toContain("R$ 1.234.568.013,55");
});

it("rejects unsupported text instead of emitting a partial document", async () => {
  await expect(createFinanceThermalEscpos({ ...receipt, person: "Nome 漢" })).rejects.toThrow("THERMAL_ESCPOS_UNSUPPORTED_TEXT");
});

it("never executes commands from institution, person, items or footer", async () => {
  const s = "ok\x00\x1b@\x1dV\x01\x1c\x10\x07\x7f\u0090";
  const { text } = inspect(await createFinanceThermalEscpos({
    ...receipt, church: s, unit: s, person: s, payment: s,
    items: [{ category: s, detail: s, amount: "R$ 123,45" }], footer: [s, "EKLESIAS"],
  }));
  expect(text.match(/ok/g)).toHaveLength(7);
});

it("centers one raster logo without interpreting its bytes as commands", async () => {
  const pixels = Buffer.alloc(96 * 96, 255);
  for (let bit = 0; bit < 8; bit++) if (0x1b & (128 >> bit)) pixels[bit] = 0;
  const png = await sharp(pixels, { raw: { width: 96, height: 96, channels: 1 } }).png().toBuffer();
  const { images, text } = inspect(await createFinanceThermalEscpos({
    ...receipt, logo: "data:image/png;base64," + png.toString("base64"),
  }));
  expect(images).toHaveLength(1);
  expect(images[0]).toHaveLength(1152);
  expect(images[0][0]).toBe(0x1b);
  expect(text).toContain("TOTAL R$ 123,45");
});

it("omits invalid and transparent logos without losing the receipt", async () => {
  const png = await sharp({ create: { width: 30, height: 15, channels: 4, background: "#00000000" } }).png().toBuffer();
  for (const value of ["AAAA", png.toString("base64")]) {
    expect(await createFinanceThermalEscpos({ ...receipt, logo: "data:image/png;base64," + value }))
      .toEqual(await createFinanceThermalEscpos(receipt));
  }
});
