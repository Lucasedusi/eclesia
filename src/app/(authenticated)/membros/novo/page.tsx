import styles from "@/modules/members/components/member-create-form/mobile-create.module.css";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { LinkPendingIndicator } from "@/components/navigation/navigation-feedback";
import { MemberCreateForm } from "@/modules/members/components/member-create-form/member-create-form";
import { getMemberFormOptions } from "@/modules/members/services/member-form-options.service";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";

export default async function NewMemberPage() {
  const context = await requireAccessContext(PERMISSIONS.membersCreate);
  const options = await getMemberFormOptions(context);

  return (
    <div className={styles.page} data-member-create>
      <PageHeader className={styles.header}
        title="Cadastrar Membro"
        subtitle="Preencha a ficha por etapas sem perder os dados ao avançar ou voltar."
        action={
          <Link href="/membros" aria-label="Voltar para membros" className="app-button-secondary">
            <ArrowLeft size={18} aria-hidden="true" />
            <span className={styles.text}>Voltar para membros</span> <LinkPendingIndicator />
          </Link>
        }
      />

      <MemberCreateForm options={options} />
    </div>
  );
}
