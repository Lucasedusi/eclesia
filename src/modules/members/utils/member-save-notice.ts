import type { MemberFormMode } from "../types/member-form.types";

type SaveNotice = { title: string; description: string; variant: "success" };

let pendingNotice: SaveNotice | null = null;

export function rememberMemberSave(mode: MemberFormMode, description: string) {
  pendingNotice = {
    title: mode === "edit" ? "Cadastro atualizado" : "Membro cadastrado",
    description,
    variant: "success",
  };
}

export function takeMemberSaveNotice() {
  const notice = pendingNotice;
  pendingNotice = null;
  return notice;
}
