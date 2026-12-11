import "server-only";

import { deflateSync } from "node:zlib";
import fontkit, { type GlyphRun } from "@pdf-lib/fontkit";
import type { PDFContext } from "pdf-lib";

// Each call to create opens a new face for a single embedded font and document.
// pdf-lib measures and then encodes many of the same labels and values.
export const memberSheetFontkit: Pick<typeof fontkit, "create"> = {
  create(bytes, name) {
    const face = fontkit.create(bytes, name);
    const layout = face.layout.bind(face);
    const runs = new Map<string, GlyphRun>();
    face.layout = (text, features) => {
      if (features !== undefined || text.length > 150) return layout(text, features);
      const previous = runs.get(text);
      if (previous) return previous;
      const result = layout(text);
      if (runs.size < 512) runs.set(text, result);
      return result;
    };
    return face;
  },
};

// Use Node's lossless DEFLATE for the image channels and embedded font subsets.
// Only this private context is changed. Other PDF generators retain their defaults.
export function configureMemberPdfCompression(context: PDFContext) {
  context.flateStream = (contents, dict = {}) => context.stream(
    deflateSync(typeof contents === "string" ? Buffer.from(contents, "latin1") : contents),
    { ...dict, Filter: "FlateDecode" },
  );
}
