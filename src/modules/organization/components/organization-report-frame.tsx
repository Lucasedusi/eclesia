"use client";

import { Download, FileText } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { congregationReportFields, regionReportKinds } from "../constants/organization-report-options";
import { OrganizationDialogShell } from "./organization-dialog-frame";
import styles from "./organization-dialog.module.css";
import * as S from "./region-report.styles";

type ReportKind = "regions" | "congregations";

function SkeletonSelect({ label }: { label: string }) {
  return <S.Field as="div">{label}<span className={`app-skeleton-block ${styles.reportSelect}`} /></S.Field>;
}

function SkeletonChoice({ title, description }: { title: string; description?: string }) {
  return (
    <S.Choice as="div" $selected={false} className={styles.reportChoice}>
      <span className={`app-skeleton-block ${styles.reportIndicator}`} />
      <span>
        <strong><span className={`app-skeleton-block ${styles.reportText}`}>{title}</span></strong>
        {description && <small><span className={`app-skeleton-block ${styles.reportText}`}>{description}</span></small>}
      </span>
    </S.Choice>
  );
}

function ReportSkeleton({ kind }: { kind: ReportKind }) {
  return (
    <div role="status" aria-label="Carregando opções do relatório" aria-busy="true">
      <S.Content aria-hidden="true">
        {kind === "regions" ? <>
          <S.Options><legend>Tipo de relatório</legend>
            {regionReportKinds.map(option => <SkeletonChoice key={option.kind} title={option.title} description={option.description} />)}
          </S.Options>
          <S.Options><SkeletonSelect label="Filtros" /><SkeletonSelect label="Formato" /></S.Options>
        </> : <>
          <S.Options><SkeletonSelect label="Filtros" /></S.Options>
          <S.Options><legend>Campos opcionais</legend>
            {congregationReportFields.map(field => <SkeletonChoice key={field.key} title={field.label} />)}
          </S.Options>
          <S.Options><SkeletonSelect label="Formato" /></S.Options>
        </>}
      </S.Content>
    </div>
  );
}

export function OrganizationReportFrame({ kind, onClose, retry, children }: {
  kind: ReportKind; onClose: () => void; retry?: () => void; children?: ReactNode;
}) {
  const regional = kind === "regions";
  return (
    <OrganizationDialogShell
      title={regional ? "Relatórios de regionais" : "Relatórios de congregações"}
      description={regional ? "Escolha o relatório e o formato do arquivo." : "Escolha os campos e o formato da listagem."}
      icon={<FileText />} size="md" className={styles.report} onClose={onClose} retry={retry}
      renderSkeleton={() => <ReportSkeleton kind={kind} />}
      pendingFooter={<S.Footer><Button disabled><Download size={16} />Baixar PDF</Button></S.Footer>}>
      {children}
    </OrganizationDialogShell>
  );
}
