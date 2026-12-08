import sharp from "sharp";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadChurchLogoPreview } from "./church-logo-preview.service";

vi.mock("server-only", () => ({}));
const cache = vi.hoisted(() => new Map<string, string>());
vi.mock("next/cache", () => ({
  unstable_cache: (read: () => Promise<string>, keys: string[]) => async () => {
    const key = JSON.stringify(keys);
    if (!cache.has(key)) cache.set(key, await read());
    return cache.get(key);
  },
}));
const church = "11111111-1111-4111-8111-111111111111";
const logo = `church-logos/${church}/22222222-2222-4222-8222-222222222222.png`;
const sign = vi.fn();
const client = { storage: { from: () => ({ createSignedUrl: sign }) } } as never;
const png = () => sharp({ create: { width: 800, height: 400, channels: 4, background: { r: 50, g: 110, b: 170, alpha: 0.3 } } }).png().toBuffer();
beforeEach(() => {
  cache.clear();
  sign.mockReset().mockResolvedValue({ data: { signedUrl: "https://storage.example.invalid/signed" }, error: null });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("autoriza cada leitura e reutiliza apenas a miniatura da mesma versão", async () => {
  const bytes = await png();
  const fetch = vi.fn(async () => new Response(new Uint8Array(bytes)));
  vi.stubGlobal("fetch", fetch);
  const src = await loadChurchLogoPreview(logo, church, client);
  expect(src).toMatch(/^data:image\/webp;base64,/);
  const image = Buffer.from(src!.split(",")[1], "base64");
  expect(await sharp(image).metadata()).toMatchObject({ width: 192, height: 96, hasAlpha: true, format: "webp" });
  expect(await loadChurchLogoPreview(logo, church, client)).toBe(src);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(sign).toHaveBeenCalledTimes(2);
  await loadChurchLogoPreview(logo.replace("22222222-", "44444444-"), church, client);
  expect(fetch).toHaveBeenCalledTimes(2);
  sign.mockResolvedValue({ data: null, error: { message: "indisponível" } });
  expect(await loadChurchLogoPreview(logo, church, client)).toBeNull();
  expect(await loadChurchLogoPreview(logo, "33333333-3333-4333-8333-333333333333", client)).toBeNull();
  expect(sign).toHaveBeenCalledTimes(4);
});

it("reduz imagens legadas embutidas e do Storage público autorizado", async () => {
  const bytes = await png();
  const inline = await loadChurchLogoPreview(`data:image/png;base64,${bytes.toString("base64")}`, church, client);
  expect(inline).toMatch(/^data:image\/webp;base64,/);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://storage.example.invalid");
  const fetch = vi.fn(async () => new Response(new Uint8Array(bytes), { headers: { "content-type": "image/png" } }));
  vi.stubGlobal("fetch", fetch);
  expect(await loadChurchLogoPreview("https://storage.example.invalid/storage/v1/object/public/logos/old.png", church, client)).toBe(inline);
  expect(await loadChurchLogoPreview("https://outro.example.invalid/logo.png", church, client)).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(sign).not.toHaveBeenCalled();
});

it("contém erros de leitura e de decodificação na prévia", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("indisponível")));
  expect(await loadChurchLogoPreview(logo, church, client)).toBeNull();
  expect(await loadChurchLogoPreview("data:image/png;base64,iVBORw0KGgo=", church, client)).toBeNull();
});
