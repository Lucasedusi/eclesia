import "server-only";

import type { Metadata } from "next";
import { APP_CONFIG } from "@/constants/app";

const assets = "/identidade/v1-1/eklesias";

export const eklesiasDescription =
  "Gerencie membros, congregações, eventos, documentos e finanças da sua igreja em um só lugar.";

export const eklesiasIcons = {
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
} satisfies NonNullable<Metadata["icons"]>;

// Largura e altura em pontos, seguidas da escala do arquivo de abertura.
const portraitScreens = [
  [375, 667, 2],
  [390, 844, 3],
  [393, 852, 3],
  [402, 874, 3],
  [430, 932, 3],
  [440, 956, 3],
] as const;

const panelAppleWebApp = {
  capable: true,
  statusBarStyle: "black-translucent",
  title: APP_CONFIG.name,
} as const;

// A suspensão da instalação preserva os favicons herdados e a barra do painel.
export const eklesiasInstallation: Metadata = process.env.EKLESIAS_PWA_ENABLED === "false"
  ? { appleWebApp: panelAppleWebApp }
  : {
    manifest: "/eklesias.webmanifest",
    icons: {
      ...eklesiasIcons,
      apple: { url: `${assets}/iphone/apple-touch-icon.png`, sizes: "180x180", type: "image/png" },
    },
    appleWebApp: {
      ...panelAppleWebApp,
      startupImage: portraitScreens.map(([width, height, scale]) => ({
        url: `/identidade/v1-1/abertura/abertura-${width * scale}x${height * scale}.png`,
        media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: portrait)`,
      })),
    },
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
