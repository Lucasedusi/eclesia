import sharp from "sharp";

// Both the upload and the PDF reader use this representation of an immutable original.
export function reportLogoPath(original: string) {
  const [church, file] = original.split("/");
  const [id, extension] = file.split(".");
  return `${church}/pdf-v1/${extension}/${id}.png`;
}

export function prepareReportLogo(bytes: Uint8Array) {
  return sharp(bytes, { limitInputPixels: 20_000_000 })
    .resize(600, 600, { fit: "inside", withoutEnlargement: true })
    .png({ palette: true, colours: 256, dither: 0, effort: 8 })
    .toBuffer();
}
