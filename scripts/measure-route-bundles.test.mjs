import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./measure-route-bundles.mjs", import.meta.url));

function build(t, extra = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "route-bundles-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const next = join(cwd, ".next");
  const paths = {
    "/(auth)/(dashboard)/page": "/",
    "/(auth)/membros/(lista)/page": "/membros",
    "/(auth)/membros/novo/page": "/membros/novo",
    "/(auth)/membros/[id]/editar/page": "/membros/[id]/editar",
    "/(auth)/estrutura-eclesiastica/page": "/estrutura-eclesiastica",
    "/(auth)/estrutura-eclesiastica/regionais/page": "/estrutura-eclesiastica/regionais",
    "/api/membros/route": "/api/membros",
    ...extra,
  };
  for (const [key, route] of Object.entries(paths)) {
    if (!key.endsWith("/page")) continue;
    const file = join(next, "server/app", key + "_client-reference-manifest.js");
    mkdirSync(join(file, ".."), { recursive: true });
    const chunks = route === "/membros" ? ["a.js", "/_next/a.js", "b.js"] : ["a.js"];
    writeFileSync(file, "globalThis.manifest = " + JSON.stringify({ clientModules: { example: { chunks } } }));
  }
  writeFileSync(join(next, "app-path-routes-manifest.json"), JSON.stringify(paths));
  for (const file of ["a.js", "b.js"]) writeFileSync(join(next, file), "x".repeat(1024));
  return (...routes) => spawnSync(process.execPath, [script, ...routes], { cwd, encoding: "utf8" });
}

test("seleciona a lista pelo mapa do build e conta cada chunk uma vez", t => {
  const result = build(t)("membros", "/membros/", "(auth)/membros/(lista)");
  assert.equal(result.status, 0, result.stderr);
  const rows = result.stdout.trim().split("\n").map(line => JSON.parse(line));
  assert.equal(rows.length, 3);
  for (const row of rows) {
    assert.equal(row.page, "/(auth)/membros/(lista)/page");
    assert.equal(row.chunks, 2);
    assert.equal(row.rawKb, 2);
  }
});

test("identifica a raiz, o modelo dinâmico e a página de redirecionamento", t => {
  const result = build(t)("/", "membros/[id]/editar", "estrutura-eclesiastica");
  assert.equal(result.status, 0, result.stderr);
  const [home, edit, redirect] = result.stdout.trim().split("\n").map(line => JSON.parse(line));
  assert.equal(home.page, "/(auth)/(dashboard)/page");
  assert.equal(edit.page, "/(auth)/membros/[id]/editar/page");
  assert.equal(redirect.redirectTo, "/estrutura-eclesiastica/regionais");
  assert.equal(redirect.page, "/(auth)/estrutura-eclesiastica/page");
});

test("recusa ambiguidades, caminhos parciais e handlers sem emitir medidas parciais", t => {
  const run = build(t, { "/(outro)/membros/page": "/membros" });
  for (const path of ["membros", "novo", "api/membros", "ausente"]) {
    const result = run("membros/novo", path);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, "");
  }
});
