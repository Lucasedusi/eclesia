import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadOrganizationReportLogo, primeOrganizationReportLogo } from "./organization-report-logo.service";

vi.mock("server-only", () => ({}));
const cache = vi.hoisted(() => new Map<string, string>());
vi.mock("next/cache", () => ({
  unstable_cache: (load: () => Promise<string>, keys: string[]) => async () => {
    const key = JSON.stringify(keys);
    if (!cache.has(key)) cache.set(key, await load());
    return cache.get(key);
  },
}));

const church = "11111111-1111-4111-8111-111111111111";
const file = "22222222-2222-4222-8222-222222222222.png";
const path = `${church}/${file}`;
const value = `church-logos/${path}`;
const png = () => sharp({ create: { width: 950, height: 475, channels: 4, background: { r: 50, g: 90, b: 155, alpha: 0.4 } } }).png().toBuffer();
const sign = vi.fn();
const download = vi.fn();
const client = { storage: { from: () => ({ createSignedUrl: sign, download }) } } as never;

beforeEach(() => {
  cache.clear();
  sign.mockReset().mockResolvedValue({ data: { signedUrl: "https://storage.example.invalid/signed" }, error: null });
  download.mockReset().mockResolvedValue({ data: null, error: new Error("indisponível") });
});
afterEach(() => vi.unstubAllGlobals());

describe("logotipo dos PDFs da Organização", () => {
  it("prepara no upload, preserva proporção e transparência e autoriza cada emissão", async () => {
    const fetchOriginal = vi.fn();
    vi.stubGlobal("fetch", fetchOriginal);
    await primeOrganizationReportLogo(church, path, await png());
    const first = await loadOrganizationReportLogo(value, church, client, "pdf");
    const metadata = await sharp(first.pdfLogoPng).metadata();
    expect(metadata).toMatchObject({ format: "png", width: 600, height: 300, hasAlpha: true, isPalette: true });
    expect(await loadOrganizationReportLogo(value, church, client, "pdf")).toEqual(first);
    expect(sign).toHaveBeenCalledTimes(2);
    expect(fetchOriginal).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();

    sign.mockResolvedValue({ data: null, error: new Error("negado") });
    expect(await loadOrganizationReportLogo(value, church, client, "pdf")).toEqual({ logoDataUri: null });
    expect(await loadOrganizationReportLogo(value, "33333333-3333-4333-8333-333333333333", client, "pdf")).toEqual({ logoDataUri: null });
    expect(sign).toHaveBeenCalledTimes(3);
  });

  it("prepara logos existentes na primeira emissão e reconhece um novo arquivo", async () => {
    const bytes = await png();
    const fetchOriginal = vi.fn(async () => new Response(new Uint8Array(bytes)));
    vi.stubGlobal("fetch", fetchOriginal);
    await loadOrganizationReportLogo(value, church, client, "pdf");
    await loadOrganizationReportLogo(value, church, client, "pdf");
    expect(fetchOriginal).toHaveBeenCalledTimes(1);
    const next = value.replace(file, "44444444-4444-4444-8444-444444444444.png");
    await loadOrganizationReportLogo(next, church, client, "pdf");
    expect(fetchOriginal).toHaveBeenCalledTimes(2);
  });

  it("mantém as logos inline e o comportamento do Excel", async () => {
    const inline = `data:image/png;base64,${(await png()).toString("base64")}`;
    expect((await loadOrganizationReportLogo(inline, church, client, "pdf")).pdfLogoPng).toBeDefined();
    expect(await loadOrganizationReportLogo(inline, church, client, "xlsx")).toEqual({ logoDataUri: inline });
    expect(sign).not.toHaveBeenCalled();
  });
});
