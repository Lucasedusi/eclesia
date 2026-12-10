import type { MemberFormMode } from "../types/member-form.types";
import type { MemberListParams } from "../types/member.types";

type SaveNotice = { title: string; description: string; variant: "success" };
type ListReturn = { accessId: string; memberId?: string; href: string; scrollY: number };

// Only the current tab needs this context. Keep search terms out of form URLs and persistent storage.
let origin: ListReturn | null = null;
let pendingSave: { accessId: string; notice: SaveNotice; scrollY: number } | null = null;

export function memberListHref(params: MemberListParams) {
  const query = new URLSearchParams();
  if (params.page > 1) query.set("page", String(params.page));
  if (params.pageSize !== 20) query.set("pageSize", String(params.pageSize));
  if (params.search) query.set("search", params.search);
  if (params.congregationId) query.set("congregation", params.congregationId);
  if (params.regionId) query.set("region", params.regionId);
  if (params.roleId) query.set("role", params.roleId);
  if (params.status !== "ACTIVE" || params.archived) query.set("status", params.status);
  if (params.memberType) query.set("type", params.memberType);
  if (params.importBatchId) query.set("importBatch", params.importBatchId);
  if (params.archived) query.set("archived", "true");
  if (params.sort !== "name_asc") query.set("sort", params.sort);
  return query.size ? `/membros?${query}` : "/membros";
}

export function rememberMemberListReturn(
  accessId: string, memberId: string | undefined, params: MemberListParams, scrollY: number,
) {
  origin = { accessId, memberId, href: memberListHref(params), scrollY };
}

export function rememberMemberSave(mode: MemberFormMode, description: string, accessId: string, memberId?: string) {
  const target = origin?.accessId === accessId && origin.memberId === memberId ? origin : null;
  origin = null;
  pendingSave = {
    accessId,
    scrollY: target?.scrollY ?? 0,
    notice: { title: mode === "edit" ? "Cadastro atualizado" : "Membro cadastrado", description, variant: "success" },
  };
  return target?.href ?? "/membros";
}

export function takeMemberSaveNotice(accessId: string) {
  // Returning without a save (cancel/back) also discards the previous form's origin.
  origin = null;
  const saved = pendingSave;
  pendingSave = null;
  return saved?.accessId === accessId ? saved : null;
}
