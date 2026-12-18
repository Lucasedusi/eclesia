import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

// Opt in with a local server running the brevo-local.cjs preload and the same E2E_BREVO_PORT.
test("reenvio recusado preserva o convite e reenvio confirmado ativa o novo link", async ({ page, browser, baseURL }) => {
  const port = Number(process.env.E2E_BREVO_PORT);
  test.skip(!port || !process.env.E2E_STORAGE_STATE || !process.env.SUPABASE_SECRET_KEY, "Requer a Brevo simulada e uma sessão local.");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  for (const url of [supabaseUrl, baseURL!]) expect(new URL(url).hostname).toBe("127.0.0.1");

  const admin = createClient(supabaseUrl, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const email = `resend-${randomUUID()}@example.invalid`;
  const readVersion = async () => (await admin.from("church_invitations").select("token_hash,expires_at,updated_at")
    .eq("email", email).single().throwOnError()).data;
  const guest = await browser.newPage({ storageState: { cookies: [], origins: [] } });
  let rejectSend = false;
  let lastPath = "";
  const mailbox = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (body.to[0].email !== email) { res.writeHead(400).end(); return; }
    lastPath = body.htmlContent.match(/\/convite\/[a-f0-9]{64}/)?.[0] ?? "";
    res.writeHead(rejectSend ? 401 : 201, { "content-type": "application/json" });
    res.end(JSON.stringify(rejectSend ? { code: "unauthorized" } : { messageId: "local-message" }));
  });
  await new Promise<void>((resolve, reject) => { mailbox.once("error", reject).listen(port, "127.0.0.1", resolve); });
  try {
    await page.goto("/usuarios");
    const form = page.locator("form:visible").filter({ has: page.getByPlaceholder("Nome do usuário") });
    await form.getByPlaceholder("Nome do usuário").fill("Convite de teste");
    await form.locator('[name="email"]').fill(email);
    await form.locator('[name="role"]').selectOption("VIEWER");
    await form.locator('[name="scope"]').selectOption("CHURCH");
    await form.getByRole("button", { name: "Enviar convite" }).click();
    const original = await form.locator("input[readonly]").inputValue();
    expect(lastPath === original).toBe(true);
    const before = await readVersion();
    const card = page.getByText(email, { exact: false }).filter({ visible: true }).locator("..");
    const resend = card.getByRole("button", { name: "Reenviar", exact: true });

    rejectSend = true;
    await resend.click();
    await expect(page.getByRole("alert").filter({ hasText: "preservou o link anterior" })).toBeVisible();
    expect(JSON.stringify(await readVersion()) === JSON.stringify(before)).toBe(true);
    await guest.setViewportSize({ width: 320, height: 640 });
    await guest.goto(original);
    await expect(guest.getByRole("heading", { name: "Crie sua senha" })).toBeVisible();
    const showPassword = guest.getByRole("button", { name: "Mostrar senha", exact: true });
    const touchTarget = await showPassword.boundingBox();
    expect(touchTarget!.width).toBeGreaterThanOrEqual(44);
    expect(touchTarget!.height).toBeGreaterThanOrEqual(44);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await showPassword.click();
    await expect(guest.getByRole("textbox", { name: /Nova senha/ })).toHaveAttribute("type", "text");

    rejectSend = false;
    await resend.click();
    await expect(page.getByRole("status").filter({ hasText: "Reenvio aceito" })).toBeVisible();
    expect(lastPath !== original && lastPath.length === original.length).toBe(true);
    await guest.goto(lastPath);
    await expect(guest.getByRole("heading", { name: "Crie sua senha" })).toBeVisible();
    await guest.goto(original);
    await expect(guest.getByRole("heading", { name: "Convite indisponível" })).toBeVisible();
    await card.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Convite cancelado." })).toBeVisible();
    await expect(card).toHaveCount(0);
    await guest.goto(lastPath);
    await expect(guest.getByRole("heading", { name: "Convite indisponível" })).toBeVisible();
  } finally {
    mailbox.closeAllConnections();
    await new Promise<void>(resolve => mailbox.close(() => resolve()));
    await guest.close();
    await admin.from("church_invitations").delete().eq("email", email).throwOnError();
  }
});
