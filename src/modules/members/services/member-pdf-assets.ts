import "server-only";

import { createHash } from "node:crypto";
import { PDFContext, type PDFDocument, PDFImage, PDFObjectCopier, PngEmbedder } from "pdf-lib";
import { createChurchPdfAssets } from "@/lib/pdf/church-document";
import { measureServerOperation } from "@/lib/performance/server-performance";

import { memberSheetFontkit, configureMemberPdfCompression } from "./member-pdf-rendering";

// A prepared PNG is at most 600 × 600. Bound both decoded pixels and compressed streams.
const MAX_LOGOS = 4;
type PreparedLogo = Awaited<ReturnType<typeof prepareLogo>>;
const logos = new Map<string, PreparedLogo | Promise<PreparedLogo>>();

async function prepareLogo(png: Uint8Array) {
  // This context contains only the image and its transparency mask, never a member PDF.
  const context = PDFContext.create();
  configureMemberPdfCompression(context);
  const embedder = await PngEmbedder.for(png);
  const ref = await embedder.embedIntoContext(context);
  return { context, ref, embedder };
}

async function cacheLogo(key: string, png: Uint8Array) {
  if (logos.size >= MAX_LOGOS) logos.delete(logos.keys().next().value!);
  const pending = prepareLogo(png);
  logos.set(key, pending);
  try {
    const prepared = await pending;
    if (logos.get(key) === pending) logos.set(key, prepared);
    return prepared;
  } catch (error) {
    if (logos.get(key) === pending) logos.delete(key);
    throw error;
  }
}

async function embedAuthorizedLogo(document: PDFDocument, churchId: string, png: Uint8Array) {
  // The caller has already authorized this image for the current request.
  const key = `${churchId}:${createHash("sha256").update(png).digest("hex")}`;
  const cached = logos.get(key);
  const operation = cached ? "members.pdf.logo.reuse" : "members.pdf.logo.prepare";
  try {
    return await measureServerOperation(operation, async () => {
      const image = await (cached ?? cacheLogo(key, png));
      // Remap the image and transparency mask into this document's own context.
      const ref = PDFObjectCopier.for(image.context, document.context).copy(image.ref);
      return PDFImage.of(ref, document, image.embedder);
    }, { supabaseCalls: 0 });
  } catch {
    // Fall back to the ordinary renderer using only this request's authorized bytes.
    return document.embedPng(png).catch(() => null);
  }
}

export async function createMemberPdfAssets(
  document: PDFDocument, church: { logoDataUri: string | null; pdfLogoPng?: Uint8Array }, churchId?: string,
  reuseSheetLayout = false,
) {
  const engine = reuseSheetLayout ? memberSheetFontkit : undefined;
  const { logoDataUri, pdfLogoPng } = church;
  if (!churchId || !pdfLogoPng) return createChurchPdfAssets(document, logoDataUri, pdfLogoPng, engine);

  const [assets, logo] = await Promise.all([
    createChurchPdfAssets(document, null, undefined, engine),
    embedAuthorizedLogo(document, churchId, pdfLogoPng),
  ]);
  return { ...assets, logo };
}
