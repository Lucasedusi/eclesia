import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ authenticated: false, calls: 0 }));
vi.mock("@/lib/supabase/proxy", () => ({
  updateSession: async (request: NextRequest) => {
    session.calls++;
    return {
      response: NextResponse.next({ request }),
      authenticated: session.authenticated,
    };
  },
}));

import { proxy } from "./proxy";

describe("finance PWA access and cache boundaries", () => {
  it("publishes an installable manifest starting at finance", () => {
    const manifest = JSON.parse(readFileSync(resolve("public/financeiro.webmanifest"), "utf8"));
    expect(manifest).toMatchObject({
      id: "/financeiro",
      start_url: "/financeiro",
      scope: "/",
      display: "standalone",
      name: "Eklesias - Gestão de Igrejas | Financeiro",
      short_name: "Financeiro",
      theme_color: "#0B3D32",
      background_color: "#F6FAF7",
      lang: "pt-BR",
    });
    expect(manifest.icons).toEqual([
      { src: "/financeiro-icon-192.png?v=1.1", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/financeiro-icon-512.png?v=1.1", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/identidade/v1-1/financeiro/android/financeiro-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/identidade/v1-1/financeiro/android/financeiro-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ]);
  });

  it.each([
    ["financeiro-icon.svg", "c3ee9be6c183b3ac70dad39ea2a1d2b8bfad0cad819b64dd63361d65c8aee236"],
    ["financeiro-icon-192.png", "fcec4aa1f19e8fdf2745690f387d28c7fb6b7f6e9b74b4479ccfa1a9b349e8ba"],
    ["financeiro-icon-512.png", "be17e104aedf7c79849df5691d19c70563c72ef81357f31fcb546f568330fd0d"],
    ["financeiro-apple-icon.png", "5cbdc8179791d42556da0f8634a6a59b7c918793c6ffe5bd46a25af726a85212"],
  ])("mantém o Giro Financeiro aprovado no endereço já distribuído de %s", (file, digest) => {
    const asset = readFileSync(resolve("public", file));
    expect(createHash("sha256").update(asset).digest("hex")).toBe(digest);
  });

  it("serves public PWA resources but retains finance authentication", async () => {
    session.authenticated = false;
    session.calls = 0;
    for (const path of ["/financeiro.webmanifest", "/financeiro-sw.js", "/financeiro-offline.html"]) {
      const response = await proxy(new NextRequest(`https://example.test${path}`));
      expect(response.status).toBe(200);
    }
    expect(session.calls).toBe(0);
    const response = await proxy(new NextRequest("https://example.test/financeiro?mes=2026-10"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/login?next=%2Ffinanceiro%3Fmes%3D2026-10");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("keeps a safe finance return path for an existing login session", async () => {
    session.authenticated = true;
    const response = await proxy(new NextRequest("https://example.test/login?next=%2Ffinanceiro"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://example.test/financeiro");
  });
});
