import { expect, test, type Page } from "@playwright/test";

const title = "Eklesias - Gestão de Igrejas";
const description = "Gerencie membros, congregações, eventos, documentos e finanças da sua igreja em um só lugar.";
const assets = "/identidade/v1-1/eklesias";
const card = 'meta[property="og:image"], meta[property="og:url"], meta[name="twitter:image"]';

async function expectEklesiasIcons(page: Page) {
  const icons = page.locator('link[rel="icon"]');
  await expect(icons).toHaveCount(3);
  await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
  for (const [scheme, file] of [["light", "favicon.svg"], ["dark", "favicon-escuro.svg"]]) {
    await expect(page.locator(`link[rel="icon"][media="(prefers-color-scheme: ${scheme})"]`))
      .toHaveAttribute("href", `${assets}/favicon/${file}`);
  }
}

test.describe("acesso público", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("mantém o nome curto e as duas variantes do B3 no acesso", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveTitle(title);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    for (const name of ["application-name", "apple-mobile-web-app-title"]) {
      await expect(page.locator(`meta[name="${name}"]`)).toHaveAttribute("content", "Eklesias");
    }
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
    await expectEklesiasIcons(page);
  });

  test("compartilha somente a URL institucional sem o destino de retorno", async ({ page }) => {
    const downloads: string[] = [];
    page.on("request", request => {
      if (request.url().includes("eklesias-compartilhamento.png")) downloads.push(request.resourceType());
    });
    await page.goto("/login?next=%2Fmembros%3Fbusca%3Dexemplo");
    await expect(page).toHaveTitle(title);
    const site = URL.parse(process.env.NEXT_PUBLIC_SITE_URL ?? "");
    const deployment = process.env.VERCEL_TARGET_ENV ?? process.env.VERCEL_ENV;
    const local = site && ["127.0.0.1", "localhost", "[::1]"].includes(site.hostname);
    const allowed = local
      ? (!deployment || deployment === "development") && ["http:", "https:"].includes(site.protocol)
      : site?.protocol === "https:";
    if (!site || site.username || site.password || !allowed) {
      await expect(page.locator(card)).toHaveCount(0);
      expect(downloads).toEqual([]);
      return;
    }
    const { origin } = site;
    const fields = {
      title, description, locale: "pt_BR", site_name: "Eklesias", type: "website",
      url: origin + "/login", image: origin + assets + "/eklesias-compartilhamento.png",
      "image:width": "1200", "image:height": "630",
      "image:alt": "Eklesias, Gestão de Igrejas. Logotipo branco sobre fundo azul.",
    };
    for (const [name, value] of Object.entries(fields)) {
      await expect(page.locator(`meta[property="og:${name}"]`)).toHaveAttribute("content", value);
    }
    expect(downloads).toEqual([]);
  });

  test("preserva as políticas dos links sensíveis e o título específico da credencial", async ({ page }) => {
    for (const path of ["/recuperar-senha", "/convite/invalido", "/verificar/membro/invalido", "/comprovante/invalido"]) {
      const response = await page.goto(path);
      expect(response?.headers()["cache-control"]).toContain("no-store");
      expect(response?.headers()["x-robots-tag"]).toContain("noindex");
      expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
      if (path === "/recuperar-senha") await expect(page).toHaveTitle(title);
      if (path.startsWith("/verificar/")) await expect(page).toHaveTitle("Validar credencial | Eklesias");
      await expect(page.locator(card)).toHaveCount(0);
    }
    await page.goto("/inscricoes/invalido/evento");
    await expect(page.locator(card)).toHaveCount(0);
  });
});

test.describe("navegação autenticada", () => {
  test.skip(!process.env.E2E_STORAGE_STATE, "Requer sessão administrativa de teste.");

  test("atualiza a aba sem misturar os ícones do painel e do Financeiro", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Membros", exact: true }).click();
    await expect(page).toHaveTitle("Membros | Eklesias");
    await expectEklesiasIcons(page);
    await expect(page.locator(card)).toHaveCount(0);
    await page.getByRole("link", { name: "Financeiro", exact: true }).click();
    await expect(page).toHaveTitle("Financeiro | Eklesias");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/financeiro.webmanifest");
    await expect(page.locator('link[rel="icon"][href*="financeiro"]').first()).toBeAttached();
    await expect(page.locator('link[rel="icon"]:not([href*="financeiro"])')).toHaveCount(0);
    await expect(page.locator(card)).toHaveCount(0);
    await page.getByRole("link", { name: "Voltar ao sistema" }).click();
    await expect(page).toHaveTitle("Painel | Eklesias");
    await expectEklesiasIcons(page);
    await expect(page.locator('link[href="/financeiro.webmanifest"]')).toHaveCount(0);
  });

  test("usa títulos de seção também no cadastro, sem herdar o cartão", async ({ page }) => {
    for (const [path, section] of [
      ["/membros/novo", "Membros"], ["/membros/importar", "Membros"], ["/membros/aniversariantes", "Membros"],
      ["/eventos", "Eventos"], ["/eventos/novo", "Eventos"], ["/documentos", "Documentos"],
      ["/estrutura-eclesiastica/regionais", "Regionais"], ["/estrutura-eclesiastica/congregacoes", "Congregações"],
      ["/estrutura-eclesiastica/cargos", "Cargos"], ["/usuarios", "Usuários"], ["/perfil", "Perfil"],
      ["/configuracoes", "Configurações"], ["/auditoria", "Auditoria"],
    ]) {
      await page.goto(path);
      await expect(page).toHaveTitle(`${section} | Eklesias`);
      await expect(page.locator(card)).toHaveCount(0);
    }
  });
});
