import { describe, expect, it } from "vitest";
import type { MemberListParams } from "../types/member.types";
import { sameMemberListFilters } from "./member-list-search";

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
