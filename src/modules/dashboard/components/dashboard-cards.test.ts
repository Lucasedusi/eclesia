import { DashboardRanking } from "./dashboard-ranking";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardCards } from "./dashboard-cards";

function cards(total: number, male: number, female: number) {
  return renderToStaticMarkup(createElement(DashboardCards, { summary: {
    total, male, female, congregationName: null, congregations: null, regions: null, roles: null, fieldRoles: null,
  } }));
}

describe("composição por sexo no Dashboard", () => {
  it("inclui os cadastros sem sexo informado no cartão de total de membros", () => {
    const html = cards(10, 3, 5);
    expect(html).toContain('class="church-dashboard-metric-value">10</strong>');
    expect(html).not.toContain("Não informado");
    expect(html.match(/<article/g)).toHaveLength(1);
  });

  it("mantém os totais zerados legíveis quando o escopo não tem membros", () => {
    const html = cards(0, 0, 0);
    expect(html).toContain("Masculino</dt><dd>0</dd>");
    expect(html).toContain("Feminino</dt><dd>0</dd>");
    expect(html).not.toContain("Não informado");
    expect(html).not.toContain("flex-grow:");
  });
});

it("exibe os quatro primeiros cargos em colunas e permite consultar o restante", () => {
  const roles = Array.from({ length: 5 }, (_, index) => ({ id: String(index), name: `Cargo ${index}`, count: 5 - index }));
  const html = renderToStaticMarkup(createElement(DashboardRanking, { roles, regions: null, congregations: null, total: 15 }));
  expect(html).toContain('aria-label="Gráfico de colunas"');
  expect(html).toContain("Cargo 3");
  expect(html).not.toContain("Cargo 4");
  expect(html).toContain("Ver todos");
});

it("oferece a lista completa no celular quando há entre seis e dez congregações", () => {
  const rows = Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: `Unidade ${i + 1}`, count: 10 - i }));
  const html = renderToStaticMarkup(createElement(DashboardRanking, { roles: null, congregations: rows, regions: [], total: 45 }));
  expect(html).toContain('data-mobile-only="true"');
  expect(html).toContain("Ver todas (6)");
});
