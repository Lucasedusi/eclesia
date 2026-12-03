import styles from "./mobile-create.module.css";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { LinkPendingIndicator } from "@/components/navigation/navigation-feedback";

type MemberFormPageProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
};

export function MemberFormPage({ title, subtitle, children }: MemberFormPageProps) {
  return (
    <div className={styles.page} data-member-form>
      <PageHeader className={styles.header}
        title={title}
        subtitle={subtitle}
        action={
          <Link href="/membros" aria-label="Voltar para membros" className="app-button-secondary">
            <ArrowLeft size={18} aria-hidden="true" />
            <span className={styles.text}>Voltar para membros</span> <LinkPendingIndicator />
          </Link>
        }
      />

      {children}
    </div>
  );
}
