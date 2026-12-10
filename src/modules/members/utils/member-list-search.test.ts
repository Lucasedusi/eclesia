import { describe, expect, it } from "vitest";
import type { MemberListParams } from "../types/member.types";
import { sameMemberListFilters, sameMemberListPage } from "./member-list-search";

const params: MemberListParams = { page: 1, pageSize: 20, sort: "name_asc", search: "", status: "ACTIVE",
  congregationId: "", regionId: "", roleId: "", memberType: "", importBatchId: "", archived: false };

describe("reuso do total de membros", () => {
  it("preserva o total ao navegar, ordenar ou trocar o tamanho da página", () => {
    expect(sameMemberListFilters(params, { ...params, page: 2, pageSize: 50, sort: "recent" })).toBe(true);
  });
  it.each(["search", "status", "regionId", "congregationId", "roleId", "memberType", "importBatchId", "archived"])(
    "renova o total ao mudar %s", field => {
      expect(sameMemberListFilters(params, { ...params, [field]: field === "archived" ? true : "novo" })).toBe(false);
    });
});

it("só substitui a consulta local pela mesma página, ordenação e filtros", () => {
  expect(sameMemberListPage(params, { ...params })).toBe(true);
  for (const changed of [{ page: 2 }, { pageSize: 50 }, { sort: "recent" }, { search: "Ana" }] as const) {
    expect(sameMemberListPage(params, { ...params, ...changed })).toBe(false);
  }
});
