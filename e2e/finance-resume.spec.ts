import { test, expect, type Page } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { printRoute, watchPrint } from "./finance-print-device";

test.use({ serviceWorkers: "block" });
test.beforeEach(() => {
  test.skip(process.env.E2E_BASE_URL !== "http://127.0.0.1:3268", "Disposable finance lab only");
  expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:56321");
  expect(process.env.E2E_FINANCE_FIXTURE).toBe("tmp/finance-e2e-fixture.json");
});
const fixture = () => JSON.parse(readFileSync("tmp/finance-e2e-fixture.json", "utf8"));
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const list = (unit: string, name: string, month = "2026-10") =>
  `/financeiro/lancamentos?unidade=${unit}&mes=${month}&search=${encodeURIComponent(name)}`;
const focus = (page: Page) => page.evaluate(() => {
  window.dispatchEvent(new Event("focus"));
  document.dispatchEvent(new Event("visibilitychange"));
});
const ready = async (page: Page) => {
  await expect(button(page, "Nova entrada")).toBeVisible();
  await expect(page.locator("main:visible .finance-transaction-results")).toHaveAttribute("aria-busy", "false");
};
function authenticated(role: "admin" | "treasurer") {
  const state = JSON.parse(readFileSync(`tmp/finance-${role}-session.json`, "utf8"));
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => state.cookies, setAll: () => {} },
  });
}
async function writeAs(role: "admin" | "treasurer", name: string, transaction?: string) {
  const f = fixture();
  const fields = {
    direction: "INCOME", cashboxId: f.boxes[f.unitId].cash, paymentMethodId: f.cashMethod,
    contributor: { kind: "UNREGISTERED", name }, issueReceipt: true,
  };
  const item = { categoryId: f.offeringId, departmentId: f.departmentId, amountCents: transaction ? 222 : 111 };
  const payload = transaction
    ? { kind: "CORRECT_TRANSACTION", id: transaction, expectedRevision: 1, reason: "Correção local",
        replacement: { ...fields, date: "2026-09-30", referenceMonth: "2026-09", item } }
    : { ...fields, kind: "RECORD", mode: "SINGLE", date: "2026-10-02", items: [item] };
  const result = await authenticated(role).rpc("execute_finance_command", { p_church_id: f.churchId,
    p_payload: { ...payload, congregationId: f.unitId, operationKey: randomUUID() } });
  expect(Boolean(result.error)).toBe(false);
  return result.data.transactionIds[0] as string;
}
async function submit(page: Page, name: string, withDocument = false) {
  const f = fixture();
  await page.goto(list(f.unitId, name));
  await button(page, "Nova entrada").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Data", { exact: true }).fill("2026-10-13");
  await dialog.getByRole("combobox", { name: "Caixa ou conta" }).selectOption(f.boxes[f.unitId].cash);
  await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
  await dialog.getByLabel("Nome da pessoa", { exact: true }).fill(name);
  await dialog.getByRole("combobox", { name: "Categoria", exact: true }).selectOption(f.offeringId);
  await dialog.getByLabel("Valor (R$)", { exact: true }).fill("1,23");
  if (withDocument) {
    await dialog.locator("summary").click();
    await dialog.locator("input[type=file]").setInputFiles({
      name: "recibo.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
    });
    await expect(dialog.getByText("recibo.pdf", { exact: true })).toBeVisible();
  }
  await dialog.getByRole("button", { name: "Salvar e fechar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(1);
}

for (const editing of [false, true]) {
  test("confirmed write updates a sibling tab" + (editing ? " after its edit finishes" : ""), async ({ page, context }) => {
    const name = "Aba " + randomUUID();
    await page.goto(list(fixture().unitId, name));
    await ready(page);
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toHaveCount(0);
    const draft = page.getByRole("dialog").getByLabel("Valor (R$)", { exact: true });
    if (editing) {
      await button(page, "Nova entrada").click();
      await draft.fill("7,89");
    }
    const writer = await context.newPage();
    await submit(writer, name);
    if (editing) {
      await expect(page.getByText(/Atualização pendente/)).toHaveCount(0);
      await expect(draft).toHaveValue("7,89");
      await expect(row).toHaveCount(0);
      page.once("dialog", prompt => prompt.accept());
      await page.getByLabel("Fechar modal").click();
    }
    await expect(row).toHaveCount(1);
    await expect(page.getByText(/Atualização pendente/)).toHaveCount(0);
  });
}

const invalidate = (page: Page) => page.evaluate(() => {
  window.dispatchEvent(new StorageEvent("storage", { key: "eclesia:finance:invalidate", newValue: "refresh" }));
});

function watchReads(page: Page) {
  const counts = { lists: 0, actions: 0 };
  page.on("request", request => {
    const h = request.headers();
    if (!request.url().includes("/financeiro/lancamentos") || h["next-router-prefetch"]) return;
    if (h.rsc && request.method() === "GET") counts.lists++;
    if (h["next-action"]) counts.actions++;
  });
  return counts;
}

test("short returns do not slide the window and time alone does not poll", async ({ page }) => {
  await page.clock.install();
  await page.goto(list(fixture().unitId, "Janela de atualização"));
  await ready(page);
  const reads = watchReads(page);
  for (let i = 0; i < 10; i++) {
    await page.clock.fastForward(1900);
    await focus(page);
    await page.clock.fastForward(200);
  }
  await page.clock.fastForward(12000);
  expect(reads.lists).toBe(0);
  await focus(page);
  await focus(page);
  await expect.poll(() => reads.lists).toBe(1);
  await expect(page.locator("main.finance-main:visible")).toHaveAttribute("aria-busy", "false");
  await page.clock.fastForward(3000);
  await invalidate(page);
  await focus(page);
  await expect.poll(() => reads.lists).toBe(2);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect.poll(() => reads.lists).toBe(3);
  expect(reads.actions).toBe(0);
});

test("a signal received during a refresh survives focus and triggers one follow-up", async ({ page }) => {
  await page.goto(list(fixture().unitId, "Retorno em andamento"));
  await ready(page);
  const reads = watchReads(page);
  const release = Promise.withResolvers<void>();
  await page.route("**/financeiro/lancamentos?**", async route => {
    if (route.request().headers().rsc) await release.promise;
    await route.continue();
  });
  try {
    await invalidate(page);
    await expect.poll(() => reads.lists).toBe(1);
    await invalidate(page);
    await focus(page);
    await page.waitForTimeout(250);
    expect(reads.lists).toBe(1);
  } finally { release.resolve(); }
  await expect.poll(() => reads.lists).toBe(2);
  await page.waitForTimeout(300);
  expect(reads.lists).toBe(2);
});

test("resuming with an untouched desktop form silently refreshes once on close", async ({page}) => {
  await page.clock.install();
  await page.goto(list(fixture().unitId, "Retomada sem edição"));
  await ready(page);
  await button(page, "Nova entrada").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.clock.fastForward(30001);
  let reads = 0;
  page.on("request", request => {
    if (request.method() === "GET" && request.headers().rsc &&
      !request.headers()["next-router-prefetch"] && request.url().includes("/financeiro/lancamentos")) reads++;
  });
  await focus(page);
  await focus(page);
  await page.waitForTimeout(360);
  await expect(page.getByText(/Atualização pendente/)).toHaveCount(0);
  expect(reads).toBe(0);
  await button(page, "Fechar modal").click();
  await expect.poll(() => reads).toBe(1);
  await ready(page);
  await expect(page.getByText(/Atualização pendente/)).toHaveCount(0);
  expect(reads).toBe(1);
});

test("resume after a different user's entry and retroactive edit refreshes the detail and both periods", async ({ page }) => {
  await page.clock.install();
  const name = "Retomada " + randomUUID();
  const f = fixture();
  await page.goto(list(f.unitId, name));
  await ready(page);
  const id = await writeAs("treasurer", name);
  const row = page.getByRole("row").filter({ hasText: name });
  await page.clock.fastForward(30001);
  await focus(page);
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: /^Detalhes / }).click();
  await expect(button(page, "Opções do lançamento")).toBeVisible();
  await writeAs("admin", name, id);
  await page.clock.fastForward(30001);
  await focus(page);
  await expect(page.getByRole("dialog")).toContainText("2,22");
  await page.getByLabel("Fechar modal").click();
  await expect(row).toHaveCount(0);
  await page.goto(list(f.unitId, name, "2026-09"));
  await expect(row).toContainText("2,22");
  await page.getByRole("combobox", { name: "Congregação", exact: true }).selectOption(f.headquartersId);
  await page.waitForURL(url => url.searchParams.get("unidade") === f.headquartersId);
  await expect(row).toHaveCount(0);
  await page.goBack();
  await expect(row).toContainText("2,22");
});

for (const direct of [false, true]) {
  test(`resuming a ${direct ? "linked" : "selected"} detail keeps content, scroll and focus`, async ({ page }) => {
    const name = "Detalhe " + randomUUID();
    const id = await writeAs("treasurer", name);
    await page.clock.install();
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto(list(fixture().unitId, name) + (direct ? "&detalhe=" + id : ""));
    if (!direct) await page.getByRole("button", { name: /^Detalhes / }).click();
    const dialog = page.getByRole("dialog", { name: "Detalhes do lançamento" });
    const history = dialog.locator("details.finance-transaction-history");
    await history.locator("summary").click();
    const print = button(page, "Imprimir comprovante");
    await print.focus();
    const before = await print.evaluate(el => {
      el.setAttribute("data-original", "yes");
      const body = el.closest("[data-modal-body]")!;
      body.scrollTop = 65;
      return body.scrollTop;
    });
    expect(before).toBeGreaterThan(0);
    const reads = watchReads(page);
    await focus(page);
    await page.clock.fastForward(500);
    expect(reads).toEqual({ lists: 0, actions: 0 });
    const release = Promise.withResolvers<void>();
    await page.route("**/financeiro/lancamentos?**", async route => {
      const headers = route.request().headers();
      if (direct ? headers.rsc : headers["next-action"]) await release.promise;
      await route.continue();
    });
    await page.clock.fastForward(30001);
    try {
      await focus(page);
      await expect.poll(() => direct ? reads.lists : reads.actions).toBe(1);
      await expect(dialog.getByRole("status", { name: "Carregando detalhes" })).toHaveCount(0);
      await expect(print).toHaveAttribute("data-original", "yes");
    } finally { release.resolve(); }
    await expect(page.locator("main.finance-main:visible")).toHaveAttribute("aria-busy", "false");
    await page.waitForTimeout(350);
    expect(reads).toEqual({ lists: 1, actions: direct ? 0 : 1 });
    await expect(history).toHaveAttribute("open", "");
    await expect(print).toBeFocused();
    expect(await dialog.locator("[data-modal-body]").evaluate(el => el.scrollTop)).toBe(before);
    await dialog.getByLabel("Fechar modal").click();
    await invalidate(page);
    await expect.poll(() => reads.lists).toBe(2);
    await expect(page.locator("main.finance-main:visible")).toHaveAttribute("aria-busy", "false");
    await expect(dialog).toHaveCount(0);
  });
}

test("closing while a detail check is pending discards late results", async ({ page }) => {
  const name = "Resposta tardia " + randomUUID();
  await writeAs("treasurer", name);
  await page.goto(list(fixture().unitId, name));
  await page.getByRole("button", { name: /^Detalhes / }).click();
  await expect(button(page, "Imprimir comprovante")).toBeVisible();
  const release = Promise.withResolvers<void>();
  const started = Promise.withResolvers<void>();
  await page.route("**/financeiro/lancamentos?**", async route => {
    if (route.request().headers()["next-action"]) {
      started.resolve();
      await release.promise;
    }
    await route.continue();
  });
  await invalidate(page);
  await started.promise;
  await page.getByLabel("Fechar modal").click();
  const finished = page.waitForResponse(r => !!r.request().headers()["next-action"]);
  release.resolve();
  await finished;
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a failed review keeps the open detail and allows immediate retry", async ({ page }) => {
  const name = "Falha " + randomUUID();
  await writeAs("treasurer", name);
  await page.goto(list(fixture().unitId, name));
  await page.getByRole("button", { name: /^Detalhes / }).click();
  const print = button(page, "Imprimir comprovante");
  await expect(print).toBeVisible();
  let fail = true;
  await page.route("**/financeiro/lancamentos?**", route => {
    if (fail && route.request().headers()["next-action"]) {
      fail = false;
      return route.abort();
    }
    return route.continue();
  });
  await invalidate(page);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("Não foi possível atualizar");
  await expect(dialog).toContainText(name);
  await expect(print).toBeDisabled();
  await button(page, "Tentar novamente").click();
  await expect(print).toBeEnabled();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});

for (const platform of ["android", "iphone"] as const) {
  test(`returning from ${platform} sharing does not dispatch a new print or reset the detail`, async ({ page }) => {
    await watchPrint(page, platform, "cancel");
    await page.clock.install();
    const name = "Volta do aplicativo " + randomUUID();
    await writeAs("treasurer", name);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(list(fixture().unitId, name));
    await page.getByRole("list", { name: "Lançamentos em cartões" }).getByRole("button").filter({ hasText: name }).click();
    const print = button(page, "Imprimir comprovante");
    let prints = 0;
    page.on("request", req => { if (req.url().endsWith(printRoute)) prints++; });
    await print.click();
    await expect(page.locator("html")).toHaveAttribute("data-shares", "1");
    await expect(page.locator("html")).toHaveAttribute("data-shared", platform === "iphone"
      ? "files|1|comprovante.escpos|application/octet-stream|1b40" : "files|1|comprovante.pdf|application/pdf|%PDF-");
    const reads = watchReads(page);
    await focus(page);
    await page.waitForTimeout(300);
    await expect(print).toBeEnabled();
    expect(reads).toEqual({ lists: 0, actions: 0 });
    expect(prints).toBe(1);
    await page.clock.fastForward(30_001);
    await focus(page);
    await expect.poll(() => reads.lists).toBe(1);
    await expect(page.locator("main.finance-main:visible")).toHaveAttribute("aria-busy", "false");
    await expect(print).toBeEnabled();
    expect(prints).toBe(1);
    await expect(page.locator("html")).toHaveAttribute("data-shares", "1");
  });

  for (const action of ["recibo.pdf", "Comprovante digital", "Imprimir comprovante"]) {
    test(`${platform} access denied by ${action} closes the detail and discards pending files`, async ({ page }) => {
      await watchPrint(page, platform, "expired");
      const name = "Negativa " + randomUUID();
      const f = fixture();
      if (action === "recibo.pdf") await submit(page, name, true);
      else {
        await writeAs("treasurer", name);
        await page.goto(list(f.unitId, name));
      }
      await page.getByRole("button", { name: /^Detalhes / }).click();
      if (action === "Imprimir comprovante") {
        await page.route("**" + printRoute, route => route.fulfill({ status: 403 }));
      } else {
        await button(page, "Imprimir comprovante").click();
        await expect(button(page, "Escolher aplicativo")).toBeVisible();
        // Simulate a resource that is no longer accessible without switching tabs.
        await page.evaluate(() => { window.open = () => null; });
        await page.route("**/financeiro/lancamentos?**", route => route.request().headers()["next-action"]
          ? route.continue({ postData: JSON.stringify([f.unitId, randomUUID()]) }) : route.continue());
      }
      await button(page, action).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByRole("alert").filter({ hasText: /acesso/ })).toBeVisible();
      await expect(button(page, "Escolher aplicativo")).toHaveCount(0);
      await expect(page.locator("html")).not.toHaveAttribute("data-shares", "1");
      const reads = watchReads(page);
      await focus(page);
      await expect.poll(() => reads.lists).toBe(1);
    });
  }

  test(`a cancellation in another session invalidates a pending ${platform} file`, async ({ page }) => {
    await watchPrint(page, platform, "expired");
    const name = "Cancelamento " + randomUUID();
    const id = await writeAs("treasurer", name);
    await page.goto(list(fixture().unitId, name));
    await page.getByRole("button", { name: /^Detalhes / }).click();
    await button(page, "Imprimir comprovante").click();
    await expect(button(page, "Escolher aplicativo")).toBeVisible();
    await cancelTransaction(id);
    await invalidate(page);
    const cancelled = page.getByRole("button", { name: /Imprimir comprovante.*Cancelado/ });
    await expect(cancelled).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await cancelled.evaluate(el =>
      Math.abs(el.getBoundingClientRect().width - el.parentElement!.getBoundingClientRect().width),
    )).toBeLessThanOrEqual(1);
    await expect(button(page, "Escolher aplicativo")).toHaveCount(0);
    await expect(button(page, "Comprovante digital")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-shares", "1");
  });
}

async function cancelTransaction(id: string) {
  const f = fixture();
  const { error } = await authenticated("admin").rpc("execute_finance_command", {
    p_church_id: f.churchId, p_payload: {
      kind: "CANCEL_TRANSACTION", operationKey: randomUUID(), congregationId: f.unitId,
      id, expectedRevision: 1, reason: "Cancelamento fictício",
    },
  });
  expect(Boolean(error)).toBe(false);
}

test("a delayed route cannot replace a reopened detail with its previous revision", async ({ page }) => {
  const name = "Reabertura " + randomUUID();
  const id = await writeAs("treasurer", name);
  await page.goto(list(fixture().unitId, name) + "&detalhe=" + id);
  await expect(button(page, "Comprovante digital")).toBeVisible();
  const release = Promise.withResolvers<void>();
  const captured = Promise.withResolvers<void>();
  await page.route("**/financeiro/lancamentos?**", async route => {
    const request = route.request();
    if (request.method() !== "GET" || !request.headers().rsc) return route.continue();
    const response = await route.fetch();
    captured.resolve();
    await release.promise;
    await route.fulfill({ response });
  });
  try {
    await invalidate(page);
    await captured.promise;
    await button(page, "Fechar modal").click();
    await cancelTransaction(id);
    await page.getByRole("button", { name: /^Detalhes / }).click();
  } finally { release.resolve(); }
  await expect(page.locator("main.finance-main:visible")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("button", { name: /Imprimir comprovante.*Cancelado/ })).toBeVisible();
  await expect(button(page, "Comprovante digital")).toHaveCount(0);
});

test("losing the session takes the open receipt out of the document", async ({ page, context }) => {
  const name = "Sessão " + randomUUID();
  await writeAs("treasurer", name);
  await page.goto(list(fixture().unitId, name));
  await page.getByRole("button", { name: /^Detalhes / }).click();
  await expect(button(page, "Imprimir comprovante")).toBeVisible();
  await context.clearCookies();
  await invalidate(page);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("dialog", { name: "Detalhes do lançamento" })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(name);
});

test("offline, reconnect and clustered resume events perform a single navigation read", async ({ page, context }) => {
  const name = "Rede " + randomUUID();
  await page.goto(list(fixture().unitId, name));
  await ready(page);
  let reads = 0;
  page.on("request", request => {
    const h = request.headers();
    if (h.rsc && !h["next-router-prefetch"] && request.method() === "GET") reads++;
  });
  await context.setOffline(true);
  await expect(page.getByText(/Sem conexão/)).toBeVisible();
  await writeAs("treasurer", name);
  await focus(page);
  await page.waitForTimeout(300);
  expect(reads).toBe(0);
  await context.setOffline(false);
  await focus(page);
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(1);
  await page.waitForTimeout(400);
  expect(reads).toBe(1);
});

for (const width of [320, 360, 390, 430, 768, 1440]) {
  test(`finance workspace and accessible form at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto(list(fixture().unitId, ""));
    const mobile = width <= 760;
    const create = button(page, mobile ? "Entrada" : "Nova entrada");
    await expect(create).toBeVisible();
    if (mobile) {
      await expect(page.getByRole("link", { name: "Contabilidade" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Contas a pagar" })).toHaveCount(0);
    }
    await create.focus();
    await page.keyboard.press("Enter");
    const form = page.getByRole("dialog", { name: "Nova entrada" });
    if (mobile) {
      await expect(form.getByLabel("Valor (R$)", { exact: true })).toBeHidden();
      await expect(form.getByRole("button", { name: /Salvar/ })).toHaveCount(0);
    } else await expect(form.getByLabel("Valor (R$)", { exact: true })).toBeVisible();
    await expect(form.getByRole("combobox", { name: /Identificação/ })).toBeVisible();
    await expect(form.getByRole("button", { name: mobile ? "Continuar" : "Salvar e fechar", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}

test("slow navigation exposes a fallback and an interrupted lookup preserves the query", async ({ page }) => {
  const f = fixture();
  await page.goto("/financeiro?unidade=" + f.unitId + "&mes=2026-10");
  const release = Promise.withResolvers<void>();
  let waiting = false;
  await page.route("**/financeiro/lancamentos?**", async route => {
    const headers = route.request().headers();
    if (headers.rsc && !headers["next-router-prefetch"] && route.request().method() === "GET") {
      waiting = true;
      await release.promise;
    }
    await route.continue();
  });
  try {
    await page.getByRole("link", { name: "Lançamentos", exact: true }).first().click();
    await expect.poll(() => waiting).toBe(true);
    await expect(page.getByRole("status", { name: "Carregando Lançamentos" }).first()).toBeVisible();
  } finally { release.resolve(); }
  await ready(page);
  await button(page, "Nova entrada").click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("combobox", { name: "Nome para busca" });
  const lookup = dialog.getByRole("button", { name: "Buscar pessoa" });
  const respond = Promise.withResolvers<void>();
  await page.route(page.url(), async route => {
    await respond.promise;
    await route.abort("connectionfailed");
  }, { times: 1 });
  try {
    // Let the automatic search start the intercepted request. Waiting to click
    // the busy button here would also block the finally that releases it.
    await input.fill("Pessoa Financeiro Teste");
    await expect(lookup).toHaveAttribute("aria-busy", "true");
    await expect(lookup).toBeDisabled();
  } finally { respond.resolve(); }
  await expect(dialog.getByText("Não foi possível concluir a busca.")).toBeVisible();
  await expect(input).toHaveValue("Pessoa Financeiro Teste");
  await lookup.click();
  await expect(dialog.getByText(/Pessoa Financeiro Teste de Nome/i).first()).toBeVisible();
});
