import "server-only";

import type { Metadata } from "next";
import { APP_CONFIG } from "@/constants/app";

const assets = "/identidade/v1-1/eklesias";

export const eklesiasDescription =
  "Gerencie membros, congregações, eventos, documentos e finanças da sua igreja em um só lugar.";

export const eklesiasIcons: NonNullable<Metadata["icons"]> = {
  icon: [
    { url: "/favicon.ico", type: "image/x-icon", sizes: "16x16 32x32 48x48" },
    {
      url: `${assets}/favicon/favicon.svg`,
      type: "image/svg+xml",
      sizes: "any",
      media: "(prefers-color-scheme: light)",
    },
    {
      url: `${assets}/favicon/favicon-escuro.svg`,
      type: "image/svg+xml",
      sizes: "any",
      media: "(prefers-color-scheme: dark)",
    },
  ],
};

function publicSiteOrigin() {
  const site = URL.parse(process.env.NEXT_PUBLIC_SITE_URL ?? "");
  if (!site || site.username || site.password) return;

  const local = ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname);
  const environment = process.env.VERCEL_TARGET_ENV ?? process.env.VERCEL_ENV;
  if (local && environment && environment !== "development") return;
  if (site.protocol !== "https:" && !(local && site.protocol === "http:")) return;
  return site.origin;
}

// A prévia usa uma origem fixa. O endereço solicitado pode conter dados do retorno ao sistema.
const origin = publicSiteOrigin();

export const publicLoginCard: Metadata["openGraph"] = origin ? {
  type: "website",
  locale: "pt_BR",
  siteName: APP_CONFIG.name,
  title: APP_CONFIG.fullName,
  description: eklesiasDescription,
  url: `${origin}/login`,
  images: [{
    url: `${origin}${assets}/eklesias-compartilhamento.png`,
    width: 1200,
    height: 630,
    alt: "Eklesias, Gestão de Igrejas. Logotipo branco sobre fundo azul.",
  }],
} : undefined;
