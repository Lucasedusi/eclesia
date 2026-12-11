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
const upload = vi.fn();
const client = { storage: { from: () => ({ createSignedUrl: sign, download, upload }) } } as never;

beforeEach(() => {
  cache.clear();
  upload.mockReset().mockResolvedValue({ error: null });
  sign.mockReset().mockResolvedValue({ data: { signedUrl: "https://storage.example.invalid/signed" }, error: null });
  download.mockReset().mockResolvedValue({ data: null, error: new Error("indisponível") });
});
afterEach(() => vi.unstubAllGlobals());

describe("logotipo dos PDFs da Organização", () => {
  it("prepara no upload, preserva proporção e transparência e autoriza cada emissão", async () => {
    const fetchOriginal = vi.fn();
    vi.stubGlobal("fetch", fetchOriginal);
    await primeOrganizationReportLogo(church, path, await png(), client);
    expect(upload).toHaveBeenCalledWith(`${church}/pdf-v1/png/${file}`, expect.any(Buffer), expect.objectContaining({ upsert: false }));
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

  it("lê a imagem pronta em paralelo com a autorização do original e exige a autorização em todas as emissões", async () => {
    const { promise, resolve } = Promise.withResolvers<{ data: { signedUrl: string }; error: null }>();
    sign.mockReturnValueOnce(promise);
    const ready = await sharp(await png()).resize(600).png().toBuffer();
    const preparedPath = `${church}/pdf-v1/png/${file}`;
    download.mockImplementation(async (key: string) => key === preparedPath
      ? { data: new Blob([new Uint8Array(ready)], { type: "image/png" }), error: null }
      : { data: null, error: new Error("Negado") });
    const fetchOriginal = vi.fn();
    vi.stubGlobal("fetch", fetchOriginal);
    const requested = loadOrganizationReportLogo(value, church, client, "sheet");
    await vi.waitFor(() => expect(download).toHaveBeenCalledWith(preparedPath, {}, expect.objectContaining({ cache: "no-store" })));
    resolve({ data: { signedUrl: "https://storage.example.invalid/signed" }, error: null });
    expect((await requested).pdfLogoPng).toEqual(ready);
    expect((await loadOrganizationReportLogo(value, church, client, "sheet")).pdfLogoPng).toEqual(ready);
    expect(sign).toHaveBeenCalledTimes(2);
    expect(download).toHaveBeenCalledTimes(1);
    sign.mockResolvedValue({ data: null, error: new Error("Revogado") });
    expect(await loadOrganizationReportLogo(value, church, client, "sheet")).toEqual({ logoDataUri: null });
    expect(fetchOriginal).not.toHaveBeenCalled();
  });

  it("não libera a variante privada se o original está ausente ou inacessível", async () => {
    const updated = value.replace("22222222", "77777777");
    sign.mockResolvedValue({ data: null, error: new Error("Negado") });
    const ready = await sharp(await png()).resize(600).png().toBuffer();
    download.mockImplementation(async (key: string) => key.includes("/pdf-v1/")
      ? { data: new Blob([new Uint8Array(ready)]), error: null }
      : { data: null, error: new Error("Negado") });
    expect(await loadOrganizationReportLogo(updated, church, client, "sheet")).toEqual({ logoDataUri: null });
    expect(await loadOrganizationReportLogo(updated, "33333333-3333-4333-8333-333333333333", client, "sheet"))
      .toEqual({ logoDataUri: null });
    expect(sign).toHaveBeenCalledTimes(1);
  });

  it.each(["ausente", "inválida"])("reconstrói a variante %s a partir do original autorizado", async kind => {
    const original = await png();
    const replacement = kind === "ausente" ? "55555555" : "66666666";
    const updated = value.replace("22222222", replacement);
    download.mockResolvedValue({ data: kind === "ausente" ? null : new Blob(["corrupt"]), error: null });
    const fetchOriginal = vi.fn(async () => new Response(new Uint8Array(original)));
    vi.stubGlobal("fetch", fetchOriginal);
    const result = await loadOrganizationReportLogo(updated, church, client, "sheet");
    expect(await sharp(result.pdfLogoPng).metadata()).toMatchObject({ width: 600, hasAlpha: true });
    expect(fetchOriginal).toHaveBeenCalledOnce();
  });

  it("mantém as logos inline e o comportamento do Excel", async () => {
    const inline = `data:image/png;base64,${(await png()).toString("base64")}`;
    expect((await loadOrganizationReportLogo(inline, church, client, "pdf")).pdfLogoPng).toBeDefined();
    expect(await loadOrganizationReportLogo(inline, church, client, "xlsx")).toEqual({ logoDataUri: inline });
    expect(sign).not.toHaveBeenCalled();
  });
});
