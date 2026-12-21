"use client";

import dynamic from "next/dynamic";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Footer } from "@/components/ui/modal.styles";
import { useMemberReport } from "../hooks/use-member-report";
import type { MemberCapabilities, MemberFilters, MemberListParams } from "../types/member.types";
import styles from "./member-report-dialog.module.css";

const ReportOptions = dynamic(() => import("./member-report-modal").then(module => module.MemberReportOptions), {
  loading: () => <>
    <div className={styles.options} role="status" aria-label="Carregando opções do relatório" aria-busy="true">
      {["Modelo", "Filtros", "Formato"].map(label =>
        <div className={styles.placeholder} aria-hidden="true" key={label}>
          {label}<span className="app-skeleton-block" />
        </div>)}
    </div>
    <Footer><Button disabled><Download size={16} />Baixar PDF</Button></Footer>
  </>,
});

export function MemberReportDialog({ params, filters, capabilities, onClose }: {
  params: MemberListParams; filters: Promise<MemberFilters | null>; capabilities: MemberCapabilities; onClose: () => void;
}) {
  const report = useMemberReport();
  return <Modal className={styles.list} title="Listagem de membros" description="Escolha o modelo, os filtros e o formato."
    icon={<FileText />} onClose={onClose} busy={report.busy}>
    <ReportOptions params={params} filters={filters} capabilities={capabilities} report={report} />
  </Modal>;
}
