import { existsSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, test, type Page, type APIRequestContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Opt-in suite for an isolated local stack with Mailpit and a signed-in administrator.
const api = process.env.E2E_AUTH_LOCAL_SUPABASE;
const mailpit = process.env.E2E_LOCAL_MAILPIT;
const localKey = process.env.SUPABASE_SECRET_KEY;
test.skip(!api || !mailpit || !localKey || !process.env.E2E_STORAGE_STATE, "Requer Supabase e Mailpit locais.");
test.beforeEach(({ baseURL }) => {
  for (const url of [api!, mailpit!, baseURL!]) {
    expect(new URL(url).hostname).toBe("127.0.0.1");
  }
});

function identity() {
  return { email: `acesso-${randomUUID()}@example.invalid`, password: randomUUID() + "Az1" };
}

async function createAccount() {
  const person = identity();
  const admin = createClient(api!, localKey!, { auth: { persistSession: false } });
  const { data, error } = await admin.auth.admin.createUser({
    ...person, email_confirm: true, user_metadata: { account_origin: "INVITATION" },
  });
  if (error) throw error;
  return { ...person, id: data.user.id, admin };
}

async function login(page: Page, person: ReturnType<typeof identity>) {
  await page.goto("/login?etapa=entrar");
  const form = page.locator("form:visible");
  await form.getByLabel("E-mail", { exact: true }).fill(person.email);
  await form.getByLabel("Senha", { exact: true }).fill(person.password);
  await form.getByRole("button", { name: "Entrar", exact: true }).click();
}

async function invite(admin: Page, email: string, role: "VIEWER" | "ACCOUNTANT") {
  await admin.goto("/usuarios");
  const form = admin.locator("form:visible").filter({ has: admin.getByPlaceholder("Nome do usuário") });
  await form.getByPlaceholder("Nome do usuário").fill("Pessoa de teste");
  await form.locator('[name="email"]').fill(email);
  await form.locator('[name="role"]').selectOption(role);
  if (role === "ACCOUNTANT") await form.getByRole("checkbox").first().check();
  else await form.locator('[name="scope"]').selectOption("CHURCH");
  await form.getByRole("button", { name: "Enviar convite" }).click();
  return form.locator("input[readonly]").inputValue();
}

async function setPassword(page: Page, password: string) {
  const form = page.locator("form:visible");
  await form.locator('[name="password"]').fill(password);
  await form.locator('[name="passwordConfirmation"]').fill(password);
  await form.getByRole("button", { name: "Salvar nova senha" }).click();
}

async function expectSuccessSpacing(page: Page) {
  const title = page.getByRole("heading", { level: 1 }).filter({ visible: true });
  const notice = page.getByRole("status").filter({ visible: true });
  await expect(notice).toBeVisible();
  const headingBox = (await title.boundingBox())!;
  const noticeBox = (await notice.boundingBox())!;
  expect(noticeBox.y - headingBox.y - headingBox.height).toBeGreaterThanOrEqual(16);
}

async function requestRecovery(page: Page, request: APIRequestContext, email: string) {
  await page.goto("/recuperar-senha");
  const form = page.locator("form:visible");
  await form.getByRole("textbox", { name: "E-mail" }).fill(email);
  await form.getByRole("button", { name: "Enviar instruções" }).click();
  await expect(page.getByRole("heading", { name: "Confira seu e-mail" })).toBeVisible();
  await expectSuccessSpacing(page);
  const inbox = process.env.E2E_BREVO_INBOX;
  if (inbox) {
    const findLink = () => {
      if (!existsSync(inbox)) return undefined;
      const entries = readFileSync(inbox, "utf8").trim().split("\n").filter(Boolean);
      for (const entry of entries) {
        const message = JSON.parse(entry);
        if (message.to[0].email === email) return message.textContent.match(/http:[^\s]+/i)?.[0];
      }
    };
    await expect.poll(() => Boolean(findLink())).toBe(true);
    const url = new URL(findLink());
    expect(url.origin).toBe(new URL(page.url()).origin);
    expect(url.pathname).toBe("/recuperar-senha/confirmar");
    return url.href;
  }
  const findMessage = async () => {
    const res = await request.get(mailpit + "/api/v1/search", { params: { query: "to:" + email } });
    return (await res.json()).messages[0]?.ID as string | undefined;
  };
  await expect.poll(findMessage).toBeTruthy();
  const message = await request.get(mailpit + "/api/v1/message/" + await findMessage());
  const link = String((await message.json()).HTML).match(/href="([^"]+)"/i)?.[1];
  if (!link) throw new Error("Mensagem local sem link de recuperação");
  const url = new URL(link.replaceAll("&amp;", "&"));
  expect(url.origin).toBe(api);
  return url.href;
}

const signedOut = { cookies: [], origins: [] };

test("convite de conta antiga preserva a senha e o onboarding respeita o estado do vínculo", async ({ page, browser }) => {
  const person = await createAccount();
  const guest = await browser.newPage({ storageState: signedOut });
  try {
    await login(guest, person);
    await expect(guest).toHaveURL(/\/acesso-indisponivel$/);
    await guest.goto("/onboarding");
    await expect(guest).toHaveURL(/\/acesso-indisponivel$/);
    const invitation = await invite(page, person.email, "VIEWER");
    await guest.goto("/onboarding");
    await expect(guest).toHaveURL(/\/aguardando-liberacao$/);
    await guest.goto(invitation);
    const form = guest.locator("form:visible");
    await expect(form.getByRole("link", { name: "Esqueci minha senha" })).toBeVisible();
    await expect(form.locator('[name="passwordConfirmation"]')).toHaveCount(0);
    await form.locator('[name="password"]').fill(randomUUID() + "A1");
    await form.getByRole("button", { name: "Entrar e aceitar convite" }).click();
    await expect(guest.getByText(/Informe a senha atual dessa conta/)).toBeVisible();
    await form.locator('[name="password"]').fill(person.password);
    await form.getByRole("button", { name: "Entrar e aceitar convite" }).click();
    await expect(guest).toHaveURL(/\/$/);
    await guest.goto(invitation);
    await expect(guest.getByRole("heading", { name: "Convite indisponível" })).toBeVisible();
    await guest.goto("/perfil");
    await guest.getByRole("link", { name: "Alterar minha senha" }).click();
    await setPassword(guest, randomUUID() + "Az1");
    await guest.getByRole("link", { name: "Continuar" }).click();
    await expect(guest).toHaveURL(/\/$/);
    const { error } = await person.admin.from("profiles").update({ status: "BLOCKED" }).eq("id", person.id);
    if (error) throw error;
    await guest.goto("/onboarding");
    await expect(guest).toHaveURL(/\/acesso-indisponivel$/);
  } finally { await guest.close(); }
});

test("contador aceita convite e altera a senha no Financeiro em desktop e celular", async ({ page, browser }) => {
  const person = identity();
  const invitation = await invite(page, person.email, "ACCOUNTANT");
  const guest = await browser.newPage({ storageState: signedOut });
  try {
    await guest.setViewportSize({ width: 390, height: 844 });
    await guest.goto(invitation);
    const form = guest.locator("form:visible");
    await form.locator('[name="password"]').fill(person.password);
    await form.locator('[name="passwordConfirmation"]').fill(person.password);
    await form.getByRole("button", { name: "Criar senha e acessar" }).click();
    await expect(guest).toHaveURL(/\/financeiro(?:\?|$)/);
    await guest.setViewportSize({ width: 1280, height: 900 });
    const shortcut = guest.getByRole("link", { name: "Alterar minha senha" });
    await shortcut.click();
    await setPassword(guest, person.password);
    await expect(guest.getByText(/diferente da atual/)).toBeVisible();
    await guest.goto("/financeiro");
    await guest.setViewportSize({ width: 390, height: 844 });
    await guest.getByRole("button", { name: "Mais", exact: true }).click();
    await shortcut.click();
    person.password = randomUUID() + "Az1";
    await setPassword(guest, person.password);
    await guest.getByRole("link", { name: "Continuar" }).click();
    await expect(guest).toHaveURL(/\/financeiro(?:\?|$)/);
    await guest.context().clearCookies();
    await login(guest, person);
    await expect(guest).toHaveURL(/\/financeiro(?:\?|$)/);
  } finally { await guest.close(); }
});

async function openRecoveryLink(page: Page, link: string) {
  await page.goto(link);
  if (process.env.E2E_BREVO_INBOX) {
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
  }
}

test("link do e-mail local altera a senha uma vez e permite solicitar outro", async ({ browser, request }) => {
  const person = await createAccount();
  const guest = await browser.newPage({ storageState: signedOut });
  try {
    const link = await requestRecovery(guest, request, person.email);
    await guest.setViewportSize({ width: 390, height: 844 });
    if (process.env.E2E_BREVO_INBOX) await guest.context().clearCookies();
    await openRecoveryLink(guest, link);
    await expect(guest).toHaveURL(/\/redefinir-senha$/);
    const newPassword = randomUUID() + "Az1";
    await setPassword(guest, newPassword);
    await expect(guest.getByRole("heading", { name: "Senha alterada" })).toBeVisible();
    await expectSuccessSpacing(guest);
    await openRecoveryLink(guest, link);
    await expect(guest.getByText(/Este link é inválido ou expirou/).filter({ visible: true })).toBeVisible();
    await expect(guest.getByRole("button", { name: "Enviar instruções" })).toBeVisible();
    await guest.context().clearCookies();
    await login(guest, person);
    await expect(guest.locator("form:visible").getByRole("alert")).toContainText("Não foi possível entrar");
    await login(guest, { ...person, password: newPassword });
    await expect(guest).toHaveURL(/\/acesso-indisponivel$/);
  } finally { await guest.close(); }
});

test("link expirado no Supabase local volta à recuperação", async ({ browser, request }) => {
  const ttl = Number(process.env.E2E_LOCAL_OTP_SECONDS);
  test.skip(!(ttl > 0 && ttl <= 60), "Requer uma expiração curta configurada no Auth local.");
  test.setTimeout((ttl + 30) * 1000);
  const person = await createAccount();
  const guest = await browser.newPage({ storageState: signedOut });
  try {
    const link = await requestRecovery(guest, request, person.email);
    await new Promise(resolve => setTimeout(resolve, (ttl + 1) * 1000));
    await openRecoveryLink(guest, link);
    await expect(guest.getByText(/Este link é inválido ou expirou/).filter({ visible: true })).toBeVisible();
    await expect(guest.getByRole("button", { name: "Salvar nova senha" })).toHaveCount(0);
  } finally { await guest.close(); }
});

test("link de recuperação por token funciona em um navegador sem sessão", async ({ browser }) => {
  const person = await createAccount();
  const { data, error } = await person.admin.auth.admin.generateLink({ type: "recovery", email: person.email });
  if (error) throw error;
  const guest = await browser.newPage({ storageState: signedOut });
  try {
    const link = "/auth/callback?" + new URLSearchParams({ token_hash: data.properties.hashed_token, type: "recovery" });
    await guest.goto(link);
    await expect(guest.getByRole("button", { name: "Salvar nova senha" })).toBeVisible();
    await guest.goto(link);
    await expect(guest.getByRole("button", { name: "Enviar instruções" })).toBeVisible();
  } finally { await guest.close(); }
});
