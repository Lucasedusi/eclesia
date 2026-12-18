import { readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { telemetryRoute } from "./telemetry-route";

it("classifica todas as páginas e nunca devolve o identificador dinâmico", () => {
  const pages = readdirSync("src/app", { recursive: true, encoding: "utf8" })
    .filter(path => path.endsWith("page.tsx"));
  for (const path of pages) {
    const template = "/" + path.split("/").slice(0, -1).filter(s => !s.startsWith("(")).join("/");
    const input = template.replace(/\[[^\]]+\]/g, "marcador") + "?filtro=marcador#marcador";
    expect(telemetryRoute(input), template).toBe(template);
    expect(telemetryRoute(template)).toBe(template);
  }
});

it.each(["/desconhecido", "/verificar/membro/x/y", "/eventos/id/aba", "/membros/id", "//outra", ""])(
  "descarta caminho fora do catálogo %s", path => expect(telemetryRoute(path)).toBeNull(),
);
