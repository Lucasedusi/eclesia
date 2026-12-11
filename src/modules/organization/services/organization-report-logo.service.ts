import "server-only";

import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { prepareReportLogo, reportLogoPath } from "@/lib/pdf/report-logo-image";
import type { createClient } from "@/lib/supabase/server";
import { CHURCH_LOGO_BUCKET, loadChurchLogoDataUri, privateChurchLogoPath, readSignedChurchLogo } from "@/modules/auth/services/church-logo.service";

type Client = Awaited<ReturnType<typeof createClient>>;
type ReportLogo = { logoDataUri: string | null; pdfLogoPng?: Uint8Array };

const sheetPngs = new Map<string, Uint8Array>();

function sheetLogoResult(source: "prepared" | "memory" | "original-cache", png: Uint8Array): ReportLogo {
  if (process.env.VERCEL_TARGET_ENV === "staging" && process.env.PERFORMANCE_TELEMETRY_ENABLED !== "false") {
    console.info("[member-sheet-logo]", { source, bytes: png.byteLength });
  }
  return { logoDataUri: null, pdfLogoPng: png };
}

function rememberSheetPng(path: string, png: Uint8Array) {
  if (!sheetPngs.has(path) && sheetPngs.size >= 4) sheetPngs.delete(sheetPngs.keys().next().value!);
  sheetPngs.set(path, png);
}

function measureSheetLogo<T>(step: string, task: () => PromiseLike<T>) {
  return measureServerOperation(`members.sheet.logo.${step}`, task,
    { route: "/api/members/[memberId]/sheet/pdf", supabaseCalls: null });
}

async function downloadPreparedLogo(client: Client, original: string): Promise<Uint8Array | null> {
  const { data, error } = await client.storage.from(CHURCH_LOGO_BUCKET)
    .download(reportLogoPath(original), {}, { cache: "no-store", signal: AbortSignal.timeout(4000) });
  if (error || !data || data.size < 33 || data.size > 2 * 1024 * 1024) return null;
  const bytes = Buffer.from(await data.arrayBuffer());
  if (!bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
      bytes.toString("ascii", 12, 16) !== "IHDR" || bytes.toString("ascii", bytes.length - 8, bytes.length - 4) !== "IEND") return null;
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  return width && height && width <= 600 && height <= 600 ? bytes : null;
}

// The upload action assigns an immutable UUID to every new private original.
// Only the prepared image goes into the cache, never a session or a signed URL.
function cachedPng(churchId: string, version: string, read: () => Promise<Uint8Array>, sheet = false) {
  return unstable_cache(async () => {
    const bytes = await read();
    const png = sheet ? await measureSheetLogo("convert", () => prepareReportLogo(bytes)) : await prepareReportLogo(bytes);
    return png.toString("base64");
  },
    ["organization-report-logo-v1", churchId, version], { revalidate: false })();
}

export async function primeOrganizationReportLogo(churchId: string, objectPath: string, bytes: Uint8Array, client: Client) {
  const png = await cachedPng(churchId, objectPath, async () => bytes);
  const { error } = await client.storage.from(CHURCH_LOGO_BUCKET).upload(reportLogoPath(objectPath), Buffer.from(png, "base64"), {
    contentType: "image/png", cacheControl: "31536000", upsert: false,
  });
  if (error) throw new Error("Não foi possível preparar a imagem da ficha.");
}

export async function loadOrganizationReportLogo(
  value: string | null, churchId: string, client: Client, format: "pdf" | "xlsx" | "sheet",
): Promise<ReportLogo> {
  if (!value) return { logoDataUri: null };
  if (format === "xlsx") return { logoDataUri: await loadChurchLogoDataUri(value, churchId, client) };

  const objectPath = privateChurchLogoPath(value, churchId);
  if (objectPath) {
    try {
      // Storage checks the current user's RLS even when another user primed the cache.
      const sign = () => client.storage.from(CHURCH_LOGO_BUCKET).createSignedUrl(objectPath, 60);
      const sheet = format === "sheet";
      const inMemory = sheet ? sheetPngs.get(objectPath) : undefined;
      // The prepared image is read under the same session. Even a memory hit must wait
      // for Storage to authorize this request on the configured original.
      const [access, prepared] = await Promise.all([
        sheet ? measureSheetLogo("authorize", sign) : sign(),
        sheet && !inMemory
          ? measureSheetLogo("prepared.read", () => downloadPreparedLogo(client, objectPath)).catch(() => null)
          : inMemory,
      ]);
      if (!access.error && access.data) {
        if (prepared) {
          if (!inMemory) rememberSheetPng(objectPath, prepared);
          return sheetLogoResult(inMemory ? "memory" : "prepared", prepared);
        }
        const readOriginal = () => readSignedChurchLogo(access.data.signedUrl, objectPath);
        const png = await cachedPng(churchId, objectPath,
          () => sheet ? measureSheetLogo("original.read", readOriginal) : readOriginal(), sheet);
        const bytes = Buffer.from(png, "base64");
        if (sheet) {
          rememberSheetPng(objectPath, bytes);
          return sheetLogoResult("original-cache", bytes);
        }
        return { logoDataUri: null, pdfLogoPng: bytes };
      }
    } catch { /* Retry through the authenticated original if signing or the cache is unavailable. */ }
  }

  const original = await loadChurchLogoDataUri(value, churchId, client);
  if (!original) return { logoDataUri: null };
  try {
    const bytes = Buffer.from(original.slice(original.indexOf(",") + 1), "base64");
    const digest = createHash("sha256").update(bytes).digest("hex");
    const png = await cachedPng(churchId, digest, async () => bytes);
    return { logoDataUri: null, pdfLogoPng: Buffer.from(png, "base64") };
  } catch {
    return { logoDataUri: original };
  }
}
