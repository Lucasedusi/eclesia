import { describe, expect, it } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { dashboardAudience, dashboardPeriod, orderedRanking, rankingPreview } from "./dashboard";

function context(role: string, scope: string, congregationId: string | null = "unit") {
  return { access: { role, scope, congregationId, status: "ACTIVE", churchId: "church" }, church: { id: "church" }, permissions: ["dashboard.view", "members.view_basic"] } as AuthContext;
}

describe("escopo do dashboard", () => {
  it("reserva o campo inteiro ao administrador do campo", () => {
    expect(dashboardAudience(context("ADMIN", "CHURCH"))).toBe("field");
    expect(dashboardAudience(context("SECRETARY", "CHURCH"))).toBeNull();
    expect(dashboardAudience(context("ADMIN", "REGION"))).toBeNull();
  });
  it.each(["SECRETARY", "TREASURER", "VIEWER"])("restringe %s à congregação vinculada", role => {
    expect(dashboardAudience(context(role, "CONGREGATION"))).toBe("congregation");
    expect(dashboardAudience(context(role, "CONGREGATION", null))).toBeNull();
    expect(dashboardAudience(context(role, "MINISTRY"))).toBeNull();
  });
  it("exige as permissões e a igreja correspondentes ao vínculo ativo", () => {
    const user = context("ADMIN","CHURCH");
    expect(dashboardAudience({ ...user, permissions: ["dashboard.view"] })).toBeNull();
    expect(dashboardAudience({ ...user, church: { ...user.church, id: "other" } })).toBeNull();
    expect(dashboardAudience({ ...user, access: { ...user.access, status: "BLOCKED" } })).toBeNull();
  });
});
it("aceita os três períodos e inicia em Dia", () => {
  expect([undefined, "all", ["month"], "week", "month"].map(dashboardPeriod)).toEqual(["today","today","today","week","month"]);
});
it("ordena por quantidade e desempata por nome sem limitar o ranking completo", () => {
  const rows = Array.from({length: 12}, (_, i) => ({id: String(i), name: String.fromCharCode(65+i), count: i === 11 ? 2 : 1}));
  expect(orderedRanking(rows.toReversed()).map(r => r.name)).toEqual(["L","A","B","C","D","E","F","G","H","I","J","K"]);
});

it("mantém a ordem em português, o desempate por ID e os grupos zerados na lista completa", () => {
  const rows = [
    { id: "3", name: "Belo", count: 1 }, { id: "2", name: "Água", count: 1 },
    { id: "1", name: "Água", count: 1 }, { id: "4", name: "Alfa", count: 0 },
  ];
  const { full, top } = rankingPreview(rows, 4);
  expect(full.map(row => row.id)).toEqual(["1", "2", "3", "4"]);
  expect(top).toEqual(full.slice(0, 3));
  expect(rows[0].id).toBe("3");
});

it.each([5, 10])("limita o gráfico a %i grupos positivos e preserva o ranking completo", limit => {
  const rows = Array.from({ length: 14 }, (_, i) => ({ id: String(i), name: `Grupo ${i}`, count: i }));
  const { top, full } = rankingPreview(rows, limit);
  expect(top.map(row => row.count)).toEqual(Array.from({ length: limit }, (_, i) => 13 - i));
  expect(full.at(-1)?.count).toBe(0);
  expect(rankingPreview(rows.slice(0, 2), limit).top.map(row => row.count)).toEqual([1]);
  expect(rankingPreview(rows.slice(0, 1), limit).top).toEqual([]);
});
