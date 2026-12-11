import { expect, test, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { extractText } from "unpdf";

const memberCode = process.env.E2E_SHEET_MEMBER_CODE;

type SheetFixture = {
  members: string[];
  sessions: Record<"congregation" | "limited" | "viewer", string>;
};

async function readSheetFixture() {
  const file = process.env.E2E_MEMBER_REPORT_FIXTURE;
  if (!file) throw new Error("O teste requer os dados fictícios de member-reports-local.");
  const { members, sessions }: SheetFixture = JSON.parse(await readFile(file, "utf8"));
  // Match the fictional members created by scripts/member-reports-local.mjs.
  const cases = {
    local: members[0], withoutSections: members[1],
    otherCongregation: members[26], archived: members[32], otherChurch: members[33],
  };
  // An invalid ID would return 404 before the authorization check.
  for (const id of Object.values(cases)) expect(id).toMatch(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  return { sessions, ...cases };
}

async function sheetText(api: APIRequestContext, memberId: string, includeSections = false) {
  const response = await api.post(`/api/members/${memberId}/sheet/pdf`, {
    data: { includeHistory: includeSections, includeEvents: includeSections },
  });
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["content-type"]).toBe("application/pdf");
  const { text } = await extractText(new Uint8Array(await response.body()), { mergePages: true });
  return text;
}

test.describe("controle de acesso à ficha individual", () => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_MEMBER_REPORT_FIXTURE, "Requer as sessões locais das listagens.");

  test("limita a ficha à igreja, congregação e cadastros não arquivados", async ({ request, playwright, baseURL }) => {
    const { sessions, local, otherCongregation, archived, otherChurch } = await readSheetFixture();
    const unit = await playwright.request.newContext({ baseURL, storageState: sessions.congregation });
    try {
      expect(await sheetText(unit, local)).toContain("Diaconisa");
      expect(await sheetText(request, otherCongregation)).toContain("MEMBRO DE TESTE 27");
      for (const [api, id] of [[unit, otherCongregation], [request, archived], [request, otherChurch]] as const) {
        const denied = await api.post(`/api/members/${id}/sheet/pdf`, { data: {} });
        expect(denied.status()).toBe(404);
        expect(denied.headers()["content-type"]).toContain("application/json");
        expect(denied.headers()["cache-control"]).toContain("no-store");
      }
    } finally { await unit.dispose(); }
  });

  test("omite documentos e cargo sem permissão e impede a exportação pelo leitor", async ({ request, playwright, baseURL }) => {
    const { sessions, local } = await readSheetFixture();
    const full = await sheetText(request, local);
    expect(full).toContain("RG-TESTE");
    expect(full).toContain("000.000.001-91");
    expect(full).not.toContain("SEGREDO_PASTORAL");
    const limited = await playwright.request.newContext({ baseURL, storageState: sessions.limited });
    try {
      const restricted = await sheetText(limited, local);
      expect(restricted).toContain("Informação restrita");
      expect(restricted).not.toMatch(/RG-TESTE|000\.?000\.?001-?91|Diaconisa|SEGREDO_PASTORAL/i);
    } finally { await limited.dispose(); }
    const viewer = await playwright.request.newContext({ baseURL, storageState: sessions.viewer });
    try {
      const denied = await viewer.post(`/api/members/${local}/sheet/pdf`, { data: {} });
      expect(denied.status()).toBe(403);
      expect(denied.headers()["content-type"]).toContain("application/json");
    } finally { await viewer.dispose(); }
  });

  test("distingue seções omitidas de histórico e eventos sem registros", async ({ request }) => {
    const { withoutSections } = await readSheetFixture();
    const basic = await sheetText(request, withoutSections);
    expect(basic).not.toMatch(/linha do tempo|eventos/i);
    const complete = await sheetText(request, withoutSections, true);
    expect(complete).toContain("Nenhum registro na linha do tempo.");
    expect(complete).toContain("Nenhum evento vinculado ao membro.");
  });
});

test.describe("ficha do membro em PDF", () => {
  test.skip(!process.env.E2E_STORAGE_STATE || !memberCode, "Requer sessão autorizada e E2E_SHEET_MEMBER_CODE de um membro de teste, com permissão para histórico e eventos");

  test.beforeEach(async ({ page }) => {
    await page.goto(`/membros?search=${encodeURIComponent(memberCode!)}`);
    await page.getByRole("button", { name: "Ver ficha" }).first().click();
    await page.getByRole("button", { name: "Baixar ficha em PDF" }).click();
    await expect(page.getByRole("dialog", { name: "Ficha do membro em PDF" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(1);
  });

  test("baixa cadastro por padrão e acrescenta apenas as seções selecionadas", async ({ page }, testInfo) => {
    const history = page.getByRole("checkbox", { name: "Linha do tempo", exact: true });
    const events = page.getByRole("checkbox", { name: "Eventos", exact: true });
    await expect(history).not.toBeChecked();
    await expect(events).not.toBeChecked();
    const dialog = page.getByRole("dialog", { name: "Ficha do membro em PDF" });
    const heightBefore = (await dialog.boundingBox())!.height;
    const buttonY = (await dialog.getByRole("button", { name: "Baixar PDF" }).boundingBox())!.y;
    const basicRequest = page.waitForRequest((request) => request.url().includes("/sheet/pdf"));
    const basicDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Baixar PDF", exact: true }).click();
    const basic = await basicDownload;
    expect((await basicRequest).postDataJSON()).toEqual({ includeHistory: false, includeEvents: false });
    expect(basic.suggestedFilename()).toMatch(/^ficha-membro-[A-Za-z0-9_-]+\.pdf$/);
    const basicPdf = await PDFDocument.load(await readFile((await basic.path())!));
    expect(basicPdf.getPages()[0].getSize()).toEqual({ width: 595.28, height: 841.89 });
    await basic.saveAs(testInfo.outputPath("ficha-basica.pdf"));
    await expect(page.getByRole("dialog", { name: "Ficha do membro em PDF" }).getByRole("status")).toHaveText("Ficha pronta. O download foi iniciado.");
    expect((await dialog.boundingBox())!.height).toBeCloseTo(heightBefore, 0);
    expect((await dialog.getByRole("button", { name: "Baixar PDF" }).boundingBox())!.y).toBeCloseTo(buttonY, 0);

    await history.check();
    await events.check();
    const fullRequest = page.waitForRequest((request) => request.url().includes("/sheet/pdf"));
    const fullDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Baixar PDF", exact: true }).click();
    const full = await fullDownload;
    expect((await fullRequest).postDataJSON()).toEqual({ includeHistory: true, includeEvents: true });
    const fullPdf = await PDFDocument.load(await readFile((await full.path())!));
    expect(fullPdf.getPageCount()).toBeGreaterThanOrEqual(basicPdf.getPageCount() + 2);
    await full.saveAs(testInfo.outputPath("ficha-completa.pdf"));
  });

  test("permite tentar novamente após erro e volta à consulta ao fechar em tela estreita", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/members/*/sheet/pdf", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "Não foi possível gerar a ficha agora. Tente novamente." }) }));
    await page.getByRole("button", { name: "Baixar PDF", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Ficha do membro em PDF" }).getByRole("alert")).toHaveText("Não foi possível gerar a ficha agora. Tente novamente.");
    await expect(page.getByRole("button", { name: "Baixar PDF", exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Ficha do membro", exact: true })).toBeVisible();
  });
});
