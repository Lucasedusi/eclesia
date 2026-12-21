import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { APP_CONFIG } from "@/constants/app";
import { eklesiasDescription } from "@/constants/brand-metadata";

vi.mock("server-only", () => ({}));

describe("instalação do Eklesias", () => {
  it("abre no painel com identidade própria e fundo Azul essencial", () => {
    const eklesias = JSON.parse(readFileSync("public/eklesias.webmanifest", "utf8"));
    const finance = JSON.parse(readFileSync("public/financeiro.webmanifest", "utf8"));
    expect(eklesias).toMatchObject({
      id: "/", start_url: "/", scope: "/", display: "standalone", lang: "pt-BR",
      name: APP_CONFIG.fullName, short_name: APP_CONFIG.name, description: eklesiasDescription,
      theme_color: APP_CONFIG.primaryColor, background_color: APP_CONFIG.primaryColor,
    });
    expect(finance).toMatchObject({ id: "/financeiro", start_url: "/financeiro", scope: "/" });
  });

  it("fornece ícones normais e adaptáveis do B3 nos dois tamanhos Android", () => {
    const { icons } = JSON.parse(readFileSync("public/eklesias.webmanifest", "utf8"));
    expect(icons).toEqual(["any", "maskable"].flatMap(purpose => [192, 512].map(size => ({
      src: `/identidade/v1-1/eklesias/android/icon${purpose === "maskable" ? "-maskable" : ""}-${size}.png`,
      sizes: `${size}x${size}`, type: "image/png", purpose,
    }))));
  });
});
