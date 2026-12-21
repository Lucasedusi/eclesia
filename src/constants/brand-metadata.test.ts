import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function loginCard(site: string | undefined, deployment?: string) {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", site);
  vi.stubEnv("VERCEL_ENV", deployment);
  vi.stubEnv("VERCEL_TARGET_ENV", deployment);
  return (await import("./brand-metadata")).publicLoginCard;
}

it("usa somente a origem configurada no cartão, sem parâmetros, fragmentos ou caminhos privados", async () => {
  expect(await loginCard("https://eklesias.com.br/outra?busca=exemplo#aba", "production")).toMatchObject({
    url: "https://eklesias.com.br/login",
    images: [{ url: "https://eklesias.com.br/identidade/v1-1/eklesias/eklesias-compartilhamento.png" }],
  });
});

it("aceita HTTP local durante o desenvolvimento", async () => {
  expect(await loginCard("http://127.0.0.1:3215")).toMatchObject({ url: "http://127.0.0.1:3215/login" });
});

it.each([undefined, "", "sem-origem", "ftp://example.org", "http://example.org", "https://usuario@example.org",
  "http://localhost:3000", "https://127.0.0.1",
])("omite o cartão com origem ausente ou imprópria para publicação (%s)", async (site) => {
  expect(await loginCard(site, "production")).toBeUndefined();
});
