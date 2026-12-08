import "server-only";

import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import sharp from "sharp";
import type { createClient } from "@/lib/supabase/server";
import { CHURCH_LOGO_BUCKET, loadChurchLogoDataUri, privateChurchLogoPath, readSignedChurchLogo } from "@/modules/auth/services/church-logo.service";

type Client = Awaited<ReturnType<typeof createClient>>;
type ReportLogo = { logoDataUri: string | null; pdfLogoPng?: Uint8Array };

async function prepare(bytes: Uint8Array) {
  return sharp(bytes, { limitInputPixels: 20_000_000 })
    .resize(600, 600, { fit: "inside", withoutEnlargement: true })
    .png({ palette: true, colours: 256, dither: 0, effort: 8 })
    .toBuffer();
}

// The upload action assigns an immutable UUID to every new private original.
// Only the prepared image goes into the cache, never a session or a signed URL.
function cachedPng(churchId: string, version: string, read: () => Promise<Uint8Array>) {
  return unstable_cache(async () => (await prepare(await read())).toString("base64"),
    ["organization-report-logo-v1", churchId, version], { revalidate: false })();
}

export async function primeOrganizationReportLogo(churchId: string, objectPath: string, bytes: Uint8Array) {
  await cachedPng(churchId, objectPath, async () => bytes);
}

export async function loadOrganizationReportLogo(
  value: string | null, churchId: string, client: Client, format: "pdf" | "xlsx",
): Promise<ReportLogo> {
  if (!value) return { logoDataUri: null };
  if (format !== "pdf") return { logoDataUri: await loadChurchLogoDataUri(value, churchId, client) };

  const objectPath = privateChurchLogoPath(value, churchId);
  if (objectPath) {
    try {
      // Storage checks the current user's RLS even when another user primed the cache.
      const { data, error } = await client.storage.from(CHURCH_LOGO_BUCKET).createSignedUrl(objectPath, 60);
      if (!error && data) {
        const png = await cachedPng(churchId, objectPath, () => readSignedChurchLogo(data.signedUrl, objectPath));
        return { logoDataUri: null, pdfLogoPng: Buffer.from(png, "base64") };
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
