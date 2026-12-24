import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument, PDFPage } from "pdf-lib";
import { afterEach, expect, it, vi } from "vitest";
import { emptyAsset, type AssetDraft } from "../utils/asset-fields";
import { createAssetPdf } from "./asset-pdf.service";

vi.mock("server-only", () => ({}));
afterEach(() => vi.restoreAllMocks());

async function render(name: string, fields: Partial<AssetDraft>) {
  const drawn = vi.spyOn(PDFPage.prototype, "drawText");
  const bytes = await createAssetPdf({
    church: { name: "Igreja de Exemplo", logoDataUri: null, address: "", phone: "", document: "" },
    headquarters: "Catedral Esperança", issuedAt: "2026-12-23T15:30:00.000Z",
    record: { id: crypto.randomUUID(), revision: 1, assetNumber: "42", values: {
      ...emptyAsset, name: "Residência pastoral", category: "REAL_ESTATE", unit_value: "420.000,00", ...fields,
    } },
  });
  const dir = process.env.ASSET_PDF_QA_DIR;
  if (dir) { await mkdir(dir, { recursive: true }); await writeFile(join(dir, name + ".pdf"), bytes); }
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
  for (const [line, options] of drawn.mock.calls) {
    const { x, y, size, font } = options!;
    expect(x! + font!.widthOfTextAtSize(line, size!)).toBeLessThanOrEqual(560);
    expect(y!).toBeGreaterThanOrEqual(28);
  }
  const text = drawn.mock.calls.map(([value]) => value).join(" ").replace(/\s+/g, " ");
  return { text, pages: pdf.getPageCount() };
}

it("imprime o imóvel com identificação, medidas, contas e emissão no padrão administrativo", async () => {
  const { pages, text } = await render("imovel", {
    location: "Rua das Flores, 120, Jardim Esperança", acquired_on: "2020-05-01", land_area_m2: "360,00",
    built_area_m2: "120,45", dimensions: "12 m de frente e 30 m de profundidade", registry_number: "001234",
    water_account: "000123", energy_unit: "00110", notes: "Imóvel recebido em doação e destinado à residência pastoral.",
    is_estimated: true,
  });
  expect(pages).toBe(1);
  for (const value of ["IGREJA DE EXEMPLO", "Catedral Esperança", "PAT-000042", "Residência pastoral", "Imóveis",
    "01/05/2020", "420.000,00", "estimado", "360,00", "120,45", "000123", "00110", "001234",
    "doação", "Eklesias", "23/12/2026", "Página 1 de 1"]) expect(text).toContain(value);
  expect(text).not.toMatch(/RENAVAM|Placa/);
});

it("identifica o grupo e o total sem exibir seções opcionais vazias", async () => {
  const { text } = await render("moveis", { name: "Cadeiras do salão", category: "FURNITURE", quantity: "30", unit_value: "120,00" });
  expect(text).toContain("R$ 120,00");
  expect(text).toContain("R$ 3.600,00");
  expect(text).not.toMatch(/Observações|Características|estimado|aquisição/i);
});

it("não perde centavos com a maior quantidade e o maior valor unitário", async () => {
  const { text } = await render("limites", { name: "Chaves", category: "TOOLS", quantity: "2147483647", unit_value: "999.999.999.999,99" });
  expect(text).toContain("2.147.483.646.999.978.525.163,53");
});

it("repete identificação e paginação sem perder textos extensos ou palavras sem espaços", async () => {
  const { pages, text } = await render("extenso", {
    name: "Residência " + "W".repeat(146), water_account: "1".repeat(64), energy_unit: "2".repeat(64),
    location: "Estrada ".repeat(37), dimensions: "W".repeat(160), registry_number: "W".repeat(80),
    notes: "Conferência após manutenção.\n".repeat(33) + "Última anotação",
  });
  expect(pages).toBeGreaterThan(1);
  expect(text.match(/PAT-000042/g)).toHaveLength(pages);
  expect(text.match(/Conferência/g)).toHaveLength(33);
  expect(text).toContain("Última anotação");
  expect(text).toContain("Página " + pages + " de " + pages);
});
