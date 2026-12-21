import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

const root = "public/identidade/v1-1";

// Referência do kit 1.1. Os hashes vêm dos originais aprovados, sem depender do ZIP em CI.
type Asset = [file: string, width: number, height: number, hasAlpha: boolean, sha256: string];
const assets: Asset[] = [
  ["marca/eklesias-horizontal-colorida.svg", 848, 228, true, "aa60256c3b7add4079fb60f59e6b0228c771190247f1325edfc716b78a53cefb"],
  ["marca/eklesias-b3-azul.svg", 512, 512, true, "fca77f8c054af7911623cdd7b35d84bf6a1bd7ce263d29f8d9387043fbde7274"],
  ["marca/eklesias-b3-branco.svg", 512, 512, true, "55d032ad574beaa3ebacf3f3dc7cf283b6a4b6cf0be1e1e5f53be5cae9989cfd"],
  ["login/celular-inferior.svg", 160, 138, true, "a51bb460054bc4c1c9ce8680fa9993288b74745877b821e18f03f2144651871a"],
  ["login/celular-superior.svg", 120, 92, true, "b0266c5c0b24f1b3a86dfb81b82ec6ef63213b2afeabad70bbfe92a946e4032f"],
  ["login/compacta.svg", 826, 204, true, "45cf0991a1594412d645a01c849de97a5254c428b338405c6d110d0f7efc598d"],
  ["login/painel-inferior.svg", 487, 205, true, "cff4fe6a7379802b4e765f790f1cb1baba5ce78e5c77ce41aa4b40b150fe41b3"],
  ["login/painel-superior.svg", 422, 280, true, "68875f40e73964f6c234016aaa852a82774736338de43865338dd100f18eb7a7"],
  ["eklesias/android/icon-192.png", 192, 192, false, "ddd30e8079bdb4c0c931d8837655de4050f88de8f1db805bf5ce2f07be15f085"],
  ["eklesias/android/icon-512.png", 512, 512, false, "bdf9051a434d937a9a43d7b89d9cd049fdf93ac1f4e9e31d86dbd7ff7fa472a8"],
  ["eklesias/android/icon-maskable-192.png", 192, 192, false, "0c760cad34f47b96164914da04b63efdd44a9b8ae2c6f5c4b186371b5127ba77"],
  ["eklesias/android/icon-maskable-512.png", 512, 512, false, "59837d659b3ee347516d77d626c1b2f7d31c8172dcd289199230ac189de7b925"],
  ["eklesias/eklesias-compartilhamento.png", 1200, 630, false, "d82350135459f9656f776e3ad68b74dd44c5019383bf67f2f590e06a5c22762a"],
  ["eklesias/favicon/favicon-16.png", 16, 16, true, "e74428f66bef92ea067b41ce3db7e44da70dbace36659288d1a11a81f113f046"],
  ["eklesias/favicon/favicon-32.png", 32, 32, true, "ec771a351b26692f4a9e1c2124b2f4a40a8974ea93d44f61b798297b862450d5"],
  ["eklesias/favicon/favicon-48.png", 48, 48, true, "4077ed06983dec073ac8f755851146d193948b716a0ff2e6975e79cb3428ace8"],
  ["eklesias/favicon/favicon-escuro.svg", 16, 16, true, "6e6393d6f7af200cc9b2350c14c17bf81f3d826a6f69e19e428ff7decf0e63ff"],
  ["eklesias/favicon/favicon.svg", 16, 16, true, "c7e3eb66c523e9ecb49953713bdfd5b6a36f1d4ec4fe1691a1fa1299006d85a1"],
  ["eklesias/iphone/apple-touch-icon.png", 180, 180, false, "45759972a424ea37f63a3d5ce2f7929fb355eb971179eea44e750745d2f5c82d"],
  ["abertura/abertura-1170x2532.png", 1170, 2532, false, "aad523d160e177ca32ed85bc9761e7fe3d88b0ec0a522f88ed79a4e8fa5f75a2"],
  ["abertura/abertura-1179x2556.png", 1179, 2556, false, "fd5cd4e55cadb24ca9c53b68c8b293eab808c5859c799a1df51140a13d0870ad"],
  ["abertura/abertura-1206x2622.png", 1206, 2622, false, "db17a7e27c513ed4fc751ec38862ade6b0ffe1464010c2044ab623f475af7d90"],
  ["abertura/abertura-1290x2796.png", 1290, 2796, false, "bbd920ff27b8f8a015ae277a1f3a1356c1b33770e4fe4b6c824642003f711f2b"],
  ["abertura/abertura-1320x2868.png", 1320, 2868, false, "441ae9f95830d42e44edfa1c573023e9f834061171320aca371e06a2811670af"],
  ["abertura/abertura-750x1334.png", 750, 1334, false, "7347acd0b6bab4a4c19703821500cd111418059365371dd95807a1c932fb5b22"],
  ["financeiro/android/financeiro-maskable-192.png", 192, 192, false, "36e000cf361445e1d16b99461255a9d0a4541e7665cb3cb57666621220972c78"],
  ["financeiro/android/financeiro-maskable-512.png", 512, 512, false, "cde5ab3570f0ca86a65bdac36af70a765af441745c0409ee28bc20420911af19"],
  ["financeiro/favicon/financeiro-16.png", 16, 16, true, "2475861cf0864d2e37590d38158550eaca57cbcfe354d4fa9413276ec6e8163e"],
  ["financeiro/favicon/financeiro-24.png", 24, 24, true, "85443a38afb38c3d1228dc963c13ae85b1809f825b6542d315959e978173330f"],
  ["financeiro/favicon/financeiro-32.png", 32, 32, true, "f05d9fe43870c73ba36d5bf22e3b4e52ef72f75d66cd8942ffdabcb69099fd44"],
  ["financeiro/favicon/financeiro-48.png", 48, 48, true, "c8dfa3dd7089563eb570233c34c5b31413774c18d02b9852a77c531239de8255"],
  ["financeiro/simbolo/financeiro-branco.svg", 512, 512, true, "774e451773549226d44a4852c5c0b5f097b635452aaa45f5761dc24874309ec7"],
  ["financeiro/simbolo/financeiro-verde.svg", 512, 512, true, "24b95b42af2f7b6741fb6bd89560ef4acd4e05188e40a4c017f2984e68e37122"],
];

describe("Identidade visual do Eklesias e do Financeiro 1.1", () => {
  it("serve o ICO aprovado sem outra versão automática do Next", () => {
    expect(existsSync("src/app/favicon.ico")).toBe(false);
    const ico = readFileSync("public/favicon.ico");
    expect(createHash("sha256").update(ico).digest("hex")).toBe(
      "0edbca059a9b1c7d795659d3d31f178aa80d254a619d90da35cabdd23fa1416b",
    );
  });

  it("publica somente a seleção da etapa 01", () => {
    const files = existsSync(root)
      ? readdirSync(root, { recursive: true, encoding: "utf8" })
          .filter(file => statSync(join(root, file)).isFile())
          .map(file => file.replaceAll("\\", "/"))
      : [];
    expect(files.sort()).toEqual(assets.map(([file]) => file).sort());
  });

  it.each(assets)("preserva a arte aprovada em %s", async (file, width, height, hasAlpha, sha256) => {
    const path = join(root, file);
    expect(existsSync(path)).toBe(true);
    const bytes = readFileSync(path);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(sha256);
    const format = file.endsWith(".svg") ? "svg" : "png";
    if (format === "svg") {
      // Os grafismos podem reutilizar caminhos internos por fragmento (#id).
      expect(bytes.toString("utf8")).not.toMatch(
        /<(?:script|foreignObject|image|text)\b|\bon\w+\s*=|\bhref\s*=\s*["'](?!#)|@(?:font-face|import)|url\s*\(\s*[^#]/i,
      );
    }
    expect(await sharp(bytes).metadata()).toMatchObject({ format, width, height, hasAlpha });
  });
});
