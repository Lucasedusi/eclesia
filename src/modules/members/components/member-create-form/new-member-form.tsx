"use client";

import { useContext, useEffect, useState } from "react";
import { redirect } from "next/navigation";
import { AdminAccessContext } from "@/components/layout/admin-access-context";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import { getNewMemberCatalogAction } from "../../actions/member-form.actions";
import type { MemberFormCatalog, MemberFormOptions } from "../../types/member-form.types";
import { getMemberFormDisplayOptions } from "../../utils/member-form-options";
import { MemberCreateForm } from "./member-create-form";

export function NewMemberForm() {
  const context = useContext(AdminAccessContext);
  if (!context || !hasPermission(context.permissions, PERMISSIONS.membersCreate)) redirect("/acesso-negado");

  return <NewMemberDraft key={context.access.id} options={getMemberFormDisplayOptions(context)} />;
}

function NewMemberDraft({ options }: { options: Omit<MemberFormOptions, "catalog"> }) {
  const [catalog, setCatalog] = useState<MemberFormCatalog | null>(null);
  const { accessId } = options;
  useEffect(() => {
    let active = true;
    getNewMemberCatalogAction(accessId).then(
      result => { if (active) setCatalog(result); },
      () => {
        if (active) setCatalog({ congregations: [], roles: [], loadErrorMessage: "Não foi possível carregar as opções de vínculo. Atualize a página para tentar novamente." });
      },
    );
    return () => { active = false; };
  }, [accessId]);

  return <MemberCreateForm options={{ ...options, catalog }} />;
}
