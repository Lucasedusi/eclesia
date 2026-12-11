import { expect, test } from "@playwright/test";

test("apresenta os quatro avisos no celular com texto legível e fechamento", async ({ page }) => {
  test.skip(!process.env.E2E_STORAGE_STATE, "Requer sessão com acesso ao design system.");
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/design-system");
  for (const [name, color] of [
    ["Toast sucesso", "rgb(13, 105, 77)"],
    ["Toast alerta", "rgb(140, 75, 0)"],
    ["Toast erro", "rgb(188, 32, 62)"],
    ["Toast neutro", "rgb(9, 88, 168)"],
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    const toast = page.getByRole(name === "Toast erro" ? "alert" : "status")
      .filter({ has: page.getByRole("button", { name: "Fechar notificação" }) });
    await expect(toast).toHaveCSS("background-color", color);
    await expect(toast.locator("p").last()).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(toast.locator("[aria-hidden] span[style]")).toHaveCSS("animation-duration", "5s");
    expect(await toast.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await toast.getByRole("button", { name: "Fechar notificação" }).click();
    await expect(toast).toBeHidden();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Toast alerta", exact: true }).click();
  const toast = page.getByRole("status").filter({ has: page.getByRole("button", { name: "Fechar notificação" }) });
  await expect(toast).toBeVisible();
  await expect(toast.locator("[aria-hidden] span[style]")).toBeHidden();
  await expect(toast).toBeHidden({ timeout: 7000 });
});
