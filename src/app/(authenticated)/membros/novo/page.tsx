import type { Metadata } from "next";
import { MemberFormPage } from "@/modules/members/components/member-create-form/member-form-page";
import { NewMemberForm } from "@/modules/members/components/member-create-form/new-member-form";

export const metadata: Metadata = { title: "Membros" };

export default function NewMemberPage() {
  return (
    <MemberFormPage title="Cadastrar Membro" subtitle="Preencha a ficha por etapas sem perder os dados ao avançar ou voltar.">
      <NewMemberForm />
    </MemberFormPage>
  );
}
