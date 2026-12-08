import "server-only";

import sharp from "sharp";
import { unstable_cache } from "next/cache";
import type { createClient } from "@/lib/supabase/server";
import { CHURCH_LOGO_BUCKET, loadChurchLogoDataUri, privateChurchLogoPath, readSignedChurchLogo } from "./church-logo.service";

type Client = Awaited<ReturnType<typeof createClient>>;

async function thumbnail(bytes: Uint8Array) {
  const image = await sharp(bytes, { limitInputPixels: 20_000_000 })
    .rotate()
    .resize({ width: 192, height: 192, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return `data:image/webp;base64,${image.toString("base64")}`;
}

export async function loadChurchLogoPreview(value: string, churchId: string, client: Client): Promise<string | null> {
  try {
    const path = privateChurchLogoPath(value, churchId);
    if (path) {
      // Storage authorizes the current session before a cached thumbnail can be returned.
      const { data, error } = await client.storage.from(CHURCH_LOGO_BUCKET).createSignedUrl(path, 60);
      if (error || !data) return null;
      return await unstable_cache(
        async () => thumbnail(await readSignedChurchLogo(data.signedUrl, path)),
        ["church-settings-logo-webp-v1", churchId, path],
        { revalidate: false },
      )();
    }

    const original = await loadChurchLogoDataUri(value, churchId, client);
    if (!original) return null;
    return await thumbnail(Buffer.from(original.slice(original.indexOf(",") + 1), "base64"));
  } catch {
    return null;
  }
}
