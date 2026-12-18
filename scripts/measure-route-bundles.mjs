import { gzipSync } from "node:zlib";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const nextDir = ".next";
if (!existsSync(nextDir)) {
  throw new Error("Execute `npm run build` antes de medir os bundles.");
}

const routes = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["membros", "documentos", "estrutura-eclesiastica/regionais", "usuarios"];

// The build maps route groups to public paths. Match whole page keys only.
const paths = JSON.parse(readFileSync(join(nextDir, "app-path-routes-manifest.json"), "utf8"));
const pages = Object.entries(paths).filter(([key]) => key.endsWith("/page"));
// These two administrative pages always redirect, even when the static shell is HTTP 200.
const redirects = new Map([
  ["/estrutura-eclesiastica", "/estrutura-eclesiastica/regionais"],
  ["/membros/cargos", "/estrutura-eclesiastica/cargos"],
]);

function measure(input) {
  const route = "/" + input.replace(/^\/+|\/+$/g, "");
  const matches = pages.filter(([key, pathname]) => pathname === route || key.slice(0, -"/page".length) === route);
  if (matches.length !== 1) {
    throw new Error(`Página ${matches.length ? "ambígua" : "não encontrada"} no mapa do build. Use o caminho exato da página.`);
  }
  const [[page, pathname]] = matches;
  const manifestPath = join(nextDir, "server", "app", page + "_client-reference-manifest.js");

  const source = readFileSync(manifestPath, "utf8");
  const manifest = JSON.parse(source.slice(source.indexOf("= {") + 2).trim().replace(/;$/, ""));
  const chunks = new Set();
  for (const clientModule of Object.values(manifest.clientModules ?? {})) {
    for (const chunk of clientModule.chunks ?? []) chunks.add(chunk.replace(/^\/_next\//, ""));
  }

  let rawBytes = 0;
  let gzipBytes = 0;
  for (const chunk of chunks) {
    const content = readFileSync(join(nextDir, chunk));
    rawBytes += content.length;
    gzipBytes += gzipSync(content).length;
  }
  return {
    route,
    pathname,
    page,
    redirectTo: redirects.get(pathname),
    chunks: chunks.size,
    rawKb: Number((rawBytes / 1024).toFixed(1)),
    gzipKb: Number((gzipBytes / 1024).toFixed(1)),
  };
}

for (const result of routes.map(measure)) console.log(JSON.stringify(result));
