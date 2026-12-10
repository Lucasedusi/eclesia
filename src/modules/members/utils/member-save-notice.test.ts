import { describe, expect, it } from "vitest";
import type { MemberListParams } from "../types/member.types";
import { memberListHref, rememberMemberListReturn, rememberMemberSave, takeMemberSaveNotice } from "./member-save-notice";

const defaults: MemberListParams = {
  page: 1, pageSize: 20, sort: "name_asc", status: "ACTIVE", search: "", archived: false,
  congregationId: "", regionId: "", roleId: "", importBatchId: "", memberType: "",
};
const filtered: MemberListParams = {
  ...defaults, page: 3, pageSize: 50, search: "Ana & José", sort: "recent", status: "",
  congregationId: "unit", regionId: "region", roleId: "role", importBatchId: "batch", memberType: "MEMBER",
};

describe("retorno da gravação à listagem", () => {
  it("mantém a rota inicial e diferencia todas as situações da situação ativa", () => {
    expect(memberListHref(defaults)).toBe("/membros");
    expect(memberListHref({ ...defaults, status: "" })).toBe("/membros?status=");
    expect(memberListHref({ ...defaults, archived: true, status: "" })).toContain("archived=true");
  });

  it("mantém uma única vez a busca aplicada, a ordenação, os filtros, a página e a rolagem", () => {
    rememberMemberListReturn("access", "member", filtered, 350);
    const href = rememberMemberSave("edit", "Salvo", "access", "member");
    expect(href).toBe("/membros?page=3&pageSize=50&search=Ana+%26+Jos%C3%A9&congregation=unit&region=region&role=role&status=&type=MEMBER&importBatch=batch&sort=recent");
    expect(takeMemberSaveNotice("access")).toMatchObject({ scrollY: 350, notice: { title: "Cadastro atualizado" } });
    expect(takeMemberSaveNotice("access")).toBeNull();
    expect(rememberMemberSave("edit", "Salvo", "access", "member")).toBe("/membros");
  });

  it("não reutiliza uma origem após cancelar, trocar de membro ou mudar de acesso", () => {
    rememberMemberListReturn("access", "member", filtered, 10);
    takeMemberSaveNotice("access");
    expect(rememberMemberSave("edit", "Salvo", "access", "member")).toBe("/membros");
    rememberMemberListReturn("access", "member", filtered, 10);
    expect(rememberMemberSave("edit", "Salvo", "access", "other")).toBe("/membros");
    rememberMemberListReturn("access", "member", filtered, 10);
    expect(rememberMemberSave("edit", "Salvo", "other", "member")).toBe("/membros");
    expect(takeMemberSaveNotice("access")).toBeNull();
  });

  it("retorna ao filtro usado para abrir um novo cadastro", () => {
    rememberMemberListReturn("access", undefined, filtered, 0);
    expect(rememberMemberSave("create", "Salvo", "access")).toBe(memberListHref(filtered));
    expect(takeMemberSaveNotice("access")?.notice.title).toBe("Membro cadastrado");
  });
});
