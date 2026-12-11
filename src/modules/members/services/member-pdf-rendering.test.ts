import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { PDFContext, PDFName } from "pdf-lib";
import { expect, it, vi } from "vitest";
import { memberSheetFontkit, configureMemberPdfCompression } from "./member-pdf-rendering";

vi.mock("server-only", () => ({}));

it("reutiliza o texto somente na fonte atual, preservando acentos e opções", async () => {
  const bytes = await readFile("public/fonts/credential/Rubik-400.ttf");
  const first = memberSheetFontkit.create(bytes);
  const other = memberSheetFontkit.create(bytes);
  const text = "Organização e filiação";
  const shaped = first.layout(text);
  expect(first.layout(text)).toBe(shaped);
  expect(other.layout(text)).not.toBe(shaped);
  expect(first.layout(text, [])).not.toBe(shaped);
  expect(first.layout(text.repeat(12))).not.toBe(first.layout(text.repeat(12)));
  expect(other.layout(text).glyphs.map(g => g.id)).toEqual(shaped.glyphs.map(g => g.id));
});

it("comprime sem perdas e mantém canais, máscaras e demais contextos independentes", () => {
  const context = PDFContext.create();
  const other = PDFContext.create();
  const original = other.flateStream;
  configureMemberPdfCompression(context);
  for (const value of [new Uint8Array([0, 255, 10, 128]), "é\u0000ÿ"]) {
    const stream = context.flateStream(value, { Subtype: "Image" });
    expect(inflateSync(stream.getContents())).toEqual(typeof value === "string" ? Buffer.from(value, "latin1") : Buffer.from(value));
    expect(stream.dict.get(PDFName.of("Filter"))).toBe(PDFName.of("FlateDecode"));
    expect(stream.dict.get(PDFName.of("Subtype"))).toBe(PDFName.of("Image"));
  }
  expect(other.flateStream).toBe(original);
});
