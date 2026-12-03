import { MemberFormPage } from "@/modules/members/components/member-create-form/member-form-page";
import { MemberCreateForm } from "@/modules/members/components/member-create-form/member-create-form";
import { getMemberFormOptions } from "@/modules/members/services/member-form-options.service";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";

export default async function NewMemberPage() {
  const context = await requireAccessContext(PERMISSIONS.membersCreate);
  const options = await getMemberFormOptions(context);

  return (
    <MemberFormPage title="Cadastrar Membro" subtitle="Preencha a ficha por etapas sem perder os dados ao avançar ou voltar.">
      <MemberCreateForm options={options} />
    </MemberFormPage>
  );
}
