import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdministrativeSkeleton, MemberBirthdayResultsSkeleton, type AdministrativeScreen } from "./administrative-skeleton";
import { memberFormSteps } from "@/modules/members/constants/member-form-options";

const screens: [AdministrativeScreen, number, number][] = [
  ["dashboard", 0, 1], ["organization", 3, 1], ["members", 4, 1], ["events", 4, 1],
  ["documents", 5, 1], ["users", 3, 2], ["audit", 0, 1], ["settings", 0, 0],
];

describe("skeletons administrativos", () => {
  it("reserva espaço para as etapas e os nove campos comuns de dados pessoais", () => {
    const html = renderToStaticMarkup(createElement(AdministrativeSkeleton, { screen: "newMember" }));
    expect(html.match(/class="app-skeleton-block [^"]*icon[^"]*"/g)).toHaveLength(1 + memberFormSteps.length);
    expect(html.match(/class="app-skeleton-block [^"]*control[^"]*"/g)).toHaveLength(11);
  });

  it.each([3, 4, 5])("respeita as %i colunas disponíveis ao atualizar aniversariantes", columns => {
    const html = renderToStaticMarkup(createElement(MemberBirthdayResultsSkeleton, { columns }));
    expect(html).toContain('role="status" aria-label="Carregando aniversariantes"');
    expect(html).toContain(`style="--count:${columns}"`);
    expect(html).not.toMatch(/<(?:button|input|a)\b/);
  });
  it.each(screens)("representa os blocos de %s durante o carregamento", (screen, stats, lists) => {
    const html = renderToStaticMarkup(createElement(AdministrativeSkeleton, { screen }));
    expect(html).toContain(`data-screen="${screen}" aria-busy="true"`);
    expect(html.match(/class="app-results-skeleton"/g) ?? []).toHaveLength(lists);
    if (stats) expect(html).toContain(`data-stats="${screen}" style="--count:${stats}"`);
    else expect(html).not.toContain("data-stats=");
    expect(html).not.toMatch(/<(?:button|input|a)\b/);
  });
});
