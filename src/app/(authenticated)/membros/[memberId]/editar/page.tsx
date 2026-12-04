import { MemberFormPage } from "@/modules/members/components/member-create-form/member-form-page";
import { notFound } from "next/navigation";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { MemberCreateForm } from "@/modules/members/components/member-create-form/member-create-form";
import { getMemberFormOptions } from "@/modules/members/services/member-form-options.service";
import { getMemberEditData } from "@/modules/members/services/member.service";

export default async function EditMemberPage({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  const context = await requireAccessContext(PERMISSIONS.membersUpdate);
  const options = getMemberFormOptions(context);
  const [initialData] = await Promise.all([getMemberEditData(context, memberId), options.catalog]);
  if (!initialData) notFound();
  return (
    <MemberFormPage title={`Editar ${initialData.full_name}`} subtitle="A versão do cadastro será verificada ao salvar para evitar sobrescritas.">
      <MemberCreateForm options={options} mode="edit" initialData={initialData} />
    </MemberFormPage>
  );
}
