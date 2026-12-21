import type { Metadata } from "next";
import { MemberFormPage } from "@/modules/members/components/member-create-form/member-form-page";
import { notFound } from "next/navigation";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { MemberCreateForm } from "@/modules/members/components/member-create-form/member-create-form";
import { getMemberFormCatalog } from "@/modules/members/services/member-form-options.service";
import { getMemberFormDisplayOptions } from "@/modules/members/utils/member-form-options";
import { getMemberEditData } from "@/modules/members/services/member.service";

export const metadata: Metadata = { title: "Membros" };

export default async function EditMemberPage({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  const context = await requireAccessContext(PERMISSIONS.membersUpdate);
  const [initialData, catalog] = await Promise.all([getMemberEditData(context, memberId), getMemberFormCatalog(context, "edit")]);
  if (!initialData) notFound();
  return (
    <MemberFormPage title={`Editar ${initialData.full_name}`} subtitle="A versão do cadastro será verificada ao salvar para evitar sobrescritas.">
      <span hidden data-active-member={memberId} />
      <MemberCreateForm
        key={`${context.access.id}:${memberId}:${initialData.updated_at}`}
        options={{ ...getMemberFormDisplayOptions(context), catalog }}
        mode="edit"
        initialData={initialData}
      />
    </MemberFormPage>
  );
}
