import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("exibe e pesquisa permissões em português sem alterar o valor selecionado", async ({ page }) => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE, "Requer a sessão e o tesoureiro do ambiente local.");
  await page.goto("/usuarios");
  const treasurer = page.getByRole("article").filter({ hasText: "Tesoureiro" }).filter({ hasText: "Unit A" });
  await treasurer.getByRole("button", { name: "Editar acesso" }).click();
  await expect(treasurer.getByText("Permitido: Financeiro · Registrar lançamentos", { exact: true })).toBeVisible();
  const field = treasurer.locator('select[name="permission"]');
  await expect(field.locator('option[value="church.view"]')).toHaveText("Igreja · Visualizar igreja");
  await expect(field.locator('option[value^="events."]')).toHaveCount(0);
  await expect(field.locator('option[value^="assets."]')).toHaveCount(0);
  await field.click();
  const options = page.getByRole("listbox", { name: "Permissão" });
  await page.getByPlaceholder("Buscar opção").fill("transferencias");
  const label = "Financeiro · Gerenciar transferências";
  await options.getByRole("option", { name: label, exact: true }).click();
  await expect(field).toHaveValue("finance.transfers.manage");
  await expect(field.locator("option:checked")).toHaveText(label);
});

test("reserva as três permissões de Patrimônio ao administrador mesmo no escopo de igreja", async ({ page }) => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE, "Requer a sessão administrativa local.");
  await page.goto("/usuarios");
  const admin = page.getByRole("article").filter({ hasText: "Administrador da Igreja" }).first();
  await admin.getByRole("button", { name: "Editar acesso" }).click();
  const field = admin.locator('select[name="permission"]');
  await expect(field.locator('option[value^="assets."]')).toHaveCount(3);
  await expect(field.locator('option[value="assets.view"]')).toHaveText("Patrimônio · Consultar bens");
  await expect(field.locator('option[value="assets.manage"]')).toHaveText("Patrimônio · Cadastrar e editar bens");
  await expect(field.locator('option[value="assets.reports.export"]')).toHaveText("Patrimônio · Emitir fichas e relatórios");
  const treasurer = page.getByRole("article")
    .filter({ has: page.locator("strong", { hasText: /^Tesoureiro$/ }) })
    .filter({ has: page.locator("strong", { hasText: /^Toda a igreja$/ }) });
  await treasurer.getByRole("button", { name: "Editar acesso" }).click();
  const treasuryField = treasurer.locator('select[name="permission"]');
  await expect(treasuryField.locator('option[value="finance.view"]')).toHaveCount(1);
  await expect(treasuryField.locator('option[value^="assets."]')).toHaveCount(0);
});

test("indica a busca e o carregamento do editor até a resposta chegar", async ({ page }) => {
  test.skip(!process.env.E2E_STORAGE_STATE, "Requer uma sessão administrativa local.");
  await page.goto("/usuarios");
  const edit = page.getByRole("button", { name: "Editar acesso" }).first();
  await expect(edit).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Buscar nome ou e-mail" });
  const email = await edit.locator("xpath=ancestor::article[1]").locator("small").first().innerText();

  async function holdAction() {
    const { promise, resolve } = Promise.withResolvers<void>();
    await page.route("**/usuarios", async route => {
      if (!route.request().headers()["next-action"]) return route.fallback();
      await promise;
      await route.continue();
    });
    return resolve;
  }

  const finishSearch = await holdAction();
  try {
    await search.fill(email);
    const status = page.getByRole("status").filter({ hasText: "Buscando usuários" });
    await expect(status.locator('[aria-hidden="true"]')).toBeVisible();
    await expect(search).toBeFocused();
    const previousCards = page.locator('[aria-busy="true"] article');
    await expect(previousCards.getByText(email, { exact: true }).first()).toBeVisible();
  } finally { finishSearch(); }
  await expect(page.getByText("Buscando usuários…")).toHaveCount(0);
  await page.unrouteAll({ behavior: "wait" });

  const finishDetails = await holdAction();
  try {
    await edit.click();
    const status = page.getByRole("status").filter({ hasText: "Carregando detalhes do acesso" });
    await expect(status.locator('[aria-hidden="true"]')).toBeVisible();
  } finally { finishDetails(); }
  await expect(page.getByLabel("Observação administrativa").first()).toBeVisible();
});

test("pagina os acessos, pesquisa além do limite da API e abre a observação apenas no editor", async ({ page }) => {
  const fixturePath = process.env.E2E_MEMBER_REPORT_FIXTURE ?? process.env.E2E_FINANCE_FIXTURE;
  test.skip(!process.env.E2E_STORAGE_STATE || !fixturePath, "Requer a igreja e a sessão do ambiente local.");
  test.setTimeout(120_000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  expect(new URL(url).hostname).toBe("127.0.0.1");
  expect(["localhost", "127.0.0.1"]).toContain(new URL(process.env.E2E_BASE_URL!).hostname);
  const local = JSON.parse(readFileSync(fixturePath!, "utf8"));
  const fixture = local.churches ? {
    churchId: local.churches[0], unitId: local.congregations[1], headquartersId: local.congregations[0],
    sessions: { admin: local.users.find((user: { name: string }) => user.name === "full").id },
  } : local;
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const suffix = randomUUID();
  const note = "Observação de teste " + suffix;
  const users: string[] = [];
  const invitationIds: string[] = [];
  const total = page.getByText("acessos cadastrados", { exact: true }).filter({ visible: true }).locator("..").locator("strong");
  const active = page.getByText("acessos ativos", { exact: true }).filter({ visible: true }).locator("..").locator("strong");
  const invites = page.getByText("convites pendentes", { exact: true }).filter({ visible: true }).first().locator("..").locator("strong");
  await page.goto("/usuarios");
  await expect(total).toHaveText(/^\d+$/);
  await expect(active).toHaveText(/^\d+$/);
  const before = Number(await total.textContent());
  const activeBefore = Number(await active.textContent());
  await expect(invites).toHaveText(/^\d+$/);
  const pendingBefore = Number(await invites.textContent());

  try {
    for (const name of ["AA", "ZZ"]) {
      const email = name.toLowerCase() + "-" + suffix + "@example.invalid";
      const result = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: name + suffix } });
      if (result.error) throw new Error("Não foi possível criar o usuário fictício.");
      users.push(result.data.user.id);
    }
    const rows = Array.from({ length: 1001 }, () => ({
      profile_id: users[0], church_id: fixture.churchId, role: "VIEWER", access_scope: "CHURCH", status: "INACTIVE", notes: note,
    }));
    const seeded = await admin.from("user_church_access").insert([
      ...rows, ...[fixture.unitId, fixture.headquartersId].map(congregation_id => ({
        profile_id: users[1], church_id: fixture.churchId, role: "ACCOUNTANT", access_scope: "CONGREGATION", congregation_id, status: "ACTIVE", notes: note,
      })),
    ]);
    expect(seeded.error?.code).toBeUndefined();
    const invitations = Array.from({ length: 23 }, (_, i) => {
      const id = randomUUID();
      invitationIds.push(id);
      const email = id + "@example.invalid";
      return { id, church_id: fixture.churchId, invited_by: fixture.sessions.admin, invited_name: "Convite de teste " + i, email,
        email_normalized: email, token_hash: randomUUID(), role: "VIEWER", access_scope: "CHURCH", status: "PENDING",
        expires_at: new Date(Date.now() + (i === 22 ? -1 : 1) * 86400000).toISOString() };
    });
    expect((await admin.from("church_invitations").insert(invitations)).error?.code).toBeUndefined();

    const document = await page.goto("/usuarios");
    expect(await document!.text()).not.toContain(note);
    await expect(total).toHaveText(String(before + 1002));
    await expect(active).toHaveText(String(activeBefore + 1));
    await expect(invites).toHaveText(String(pendingBefore + 22));
    const edit = page.getByRole("button", { name: "Editar acesso" });
    await expect(edit).toHaveCount(20);
    const nav = page.getByRole("navigation", { name: "Páginas de usuários" });
    await nav.getByRole("button", { name: "Próxima" }).click();
    await expect(nav).toContainText("Página 2");
    await expect(edit).toHaveCount(20);
    const inviteNav = page.getByRole("navigation", { name: "Páginas de convites" });
    await inviteNav.getByRole("button", { name: "Próxima" }).click();
    await expect(inviteNav).toContainText("Página 2");
    await expect(page.getByRole("button", { name: "Reenviar" })).toHaveCount(2);
    await expect(page.getByText("Convite de teste 22", { exact: true })).toHaveCount(0);

    const search = page.getByRole("searchbox", { name: "Buscar nome ou e-mail" });
    await search.fill("aa-" + suffix);
    await expect(nav).toContainText("Página 1");
    await expect(edit).toHaveCount(20);
    await nav.getByRole("button", { name: "Próxima" }).click();
    await expect(nav).toContainText("Página 2");
    await expect(edit).toHaveCount(20);
    await page.getByLabel("Filtrar por situação").selectOption("ACTIVE");
    await expect(page.getByText("Nenhum usuário encontrado com estes filtros.")).toBeVisible();
    await page.getByLabel("Filtrar por papel").selectOption("ACCOUNTANT");
    await search.fill("zz-" + suffix);
    await expect(edit).toHaveCount(1);
    await expect(nav).toHaveCount(0);
    await expect(total).toHaveText(String(before + 1002));
    await edit.click();
    await expect(page.getByLabel("Observação administrativa").filter({ visible: true }).first()).toHaveValue(note);
    const units = page.getByRole("group", { name: "Congregações autorizadas" });
    await expect(units.locator("input:checked")).toHaveCount(2);
    await search.fill('["%,_*');
    await expect(page.getByText("Nenhum usuário encontrado com estes filtros.")).toBeVisible();
  } finally {
    if (invitationIds.length) await admin.from("church_invitations").delete().eq("church_id", fixture.churchId).in("id", invitationIds).throwOnError();
    for (const id of users) {
      const cleanup = await admin.auth.admin.deleteUser(id);
      if (cleanup.error) throw new Error("Não foi possível remover o usuário fictício.");
    }
  }
});
