import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

// Local fixtures only. Inspect responses in memory, leaving no document on disk.
const code = process.env.E2E_SHEET_MEMBER_CODE;
test.skip(!process.env.E2E_STORAGE_STATE || !code || !process.env.E2E_DOCUMENT_TITLE,
  "Requer laboratório com sessão, membro ativo e documento fictícios.");

test.beforeEach(async ({ page, baseURL }) => {
  if (!baseURL || !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) {
    throw new Error("Este ensaio exige um servidor local.");
  }
  await page.addInitScript(() => {
    const createUrl = URL.createObjectURL;
    const documents = new Map<string, Blob>();
    URL.createObjectURL = object => {
      const url = createUrl.call(URL, object);
      if (object instanceof Blob) documents.set(url, object);
      return url;
    };
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download && this.href.startsWith("blob:")) {
        const file = documents.get(this.href);
        documents.delete(this.href);
        if (file) Object.assign(window, { capturedDocument: file });
        return;
      }
      click.call(this);
    };
  });
});

async function openMember(page: Page) {
  await page.goto(`/membros?search=${encodeURIComponent(code!)}`);
  await page.getByRole("button", { name: "Ver ficha" }).first().click();
}

async function readPdf(page: Page, endpoint: string, button: string) {
  const response = page.waitForResponse(r => new URL(r.url()).pathname.endsWith(endpoint) && r.request().method() === "POST");
  await page.getByRole("button", { name: button, exact: true }).click();
  const result = await response;
  expect(result.status()).toBe(200);
  expect(result.headers()["cache-control"]).toContain("no-store");
  // Chromium can discard the response body after the browser consumes it.
  // Read the actual blob passed to the download link in both engines.
  await page.waitForFunction(() => "capturedDocument" in window);
  const bytes = await page.evaluate(async () => {
    const target = window as Window & { capturedDocument?: Blob };
    const file = target.capturedDocument!;
    delete target.capturedDocument;
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(new Error("Falha ao ler o PDF em memória."));
      reader.readAsDataURL(file);
    });
  });
  return PDFDocument.load(Buffer.from(bytes, "base64"));
}

test("encontra um documento de teste e separa a lixeira da listagem ativa", async ({ page }) => {
  await page.goto("/documentos");
  await page.getByLabel("Pesquisar documentos").fill(process.env.E2E_DOCUMENT_TITLE!);
  const match = page.getByText(process.env.E2E_DOCUMENT_TITLE!, { exact: true });
  await expect(match).toHaveCount(1);
  const state = page.getByLabel("Situação", { exact: true }).first();
  await state.selectOption("DELETED");
  await expect(match).toHaveCount(0);
  await state.selectOption("ACTIVE");
  await expect(match).toBeVisible();
});

test("mantém a ficha básica e acrescenta histórico e eventos apenas após seleção", async ({ page }) => {
  await openMember(page);
  await page.getByRole("button", { name: "Baixar ficha em PDF" }).click();
  const history = page.getByRole("checkbox", { name: "Linha do tempo", exact: true });
  const events = page.getByRole("checkbox", { name: "Eventos", exact: true });
  await expect(history).not.toBeChecked();
  await expect(events).not.toBeChecked();
  const basic = await readPdf(page, "/sheet/pdf", "Baixar PDF");
  expect(basic.getPageCount()).toBeGreaterThan(0);
  await history.check();
  await events.check();
  const full = await readPdf(page, "/sheet/pdf", "Baixar PDF");
  expect(full.getPageCount()).toBeGreaterThanOrEqual(basic.getPageCount());
});

test("vira a prévia da credencial e confere os dois formatos da mesma emissão", async ({ page }) => {
  await openMember(page);
  await page.getByRole("button", { name: "Gerar credencial" }).click();
  await page.getByRole("button", { name: "Mostrar verso da credencial" }).click();
  await page.getByRole("button", { name: "Mostrar frente da credencial" }).press("Enter");
  const fold = await readPdf(page, "/credential/pdf", "Imprimir e dobrar (A4)");
  expect(fold.getPageCount()).toBe(1);
  const pvc = await readPdf(page, "/credential/pdf", "PDF para gráfica/PVC");
  expect(pvc.getPageCount()).toBe(2);
  expect(pvc.getPage(0).getTrimBox().width * 25.4 / 72).toBeCloseTo(85.6, 1);
});

for (const section of ["regionais", "congregacoes"]) {
  test(`confere a listagem de ${section} na sessão autorizada`, async ({ page }) => {
    await page.goto(`/estrutura-eclesiastica/${section}`);
    await page.getByRole("button", { name: "Relatório", exact: true }).click();
    const endpoint = section === "regionais" ? "/regions/reports" : "/congregations/reports";
    const pdf = await readPdf(page, endpoint, "Baixar PDF");
    expect(pdf.getPageCount()).toBeGreaterThan(0);
  });
}
