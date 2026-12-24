"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReportDownload } from "@/lib/use-report-download";
import { OrganizationDialogContents } from "@/modules/organization/components/organization-dialog-frame";
import * as S from "@/modules/organization/components/region-report.styles";
import { ASSET_CATEGORIES, type AssetCategory } from "../constants/assets";
import type { AssetReportOptions } from "../validations/asset-page.schemas";
import type { AssetReportProps } from "./asset-dialog";
import styles from "./asset-dialog.module.css";

export function AssetReportModal({ initialCategory, scope }: AssetReportProps) {
  const [category, setCategory] = useState(initialCategory);
  const [format, setFormat] = useState<AssetReportOptions["format"]>("pdf");
  const { feedback, setFeedback, download, busy } = useReportDownload<AssetReportOptions>({
    endpoint: "/api/assets/report", filenamePrefix: "patrimonio",
    successMessage: "Relatório pronto. O download foi iniciado.",
  });

  function generate() {
    if (!category) return;
    const options = { category, format };
    void download(options, {
      headers: { "X-Asset-Access": scope.accessId, "X-Asset-Headquarters": scope.headquartersId },
      body: options,
    });
  }

  return <OrganizationDialogContents busy={busy} footer={<S.Footer>
    <Button onClick={generate} disabled={!category || busy} loading={busy}>
      <Download size={16} />{busy ? "Gerando relatório…" : format === "pdf" ? "Baixar PDF" : "Baixar Excel"}
    </Button>
  </S.Footer>}>
    <S.Content aria-busy={busy}>
      <S.Options className={styles.reportFields} disabled={busy}>
        <S.Field>Categoria<S.SelectBox>
          <S.SelectControl aria-label="Categoria do relatório" value={category} onChange={event => {
            setCategory(event.target.value as AssetCategory);
            setFeedback(null);
          }}>
            <option value="" disabled>Selecione uma categoria</option>
            {Object.entries(ASSET_CATEGORIES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </S.SelectControl>
        </S.SelectBox></S.Field>
        <S.Field>Formato<S.SelectBox>
          <S.SelectControl aria-label="Formato" value={format} onChange={event => {
            setFormat(event.target.value === "xlsx" ? "xlsx" : "pdf");
            setFeedback(null);
          }}>
            <option value="pdf">PDF para impressão</option>
            <option value="xlsx">Excel (.xlsx)</option>
          </S.SelectControl>
        </S.SelectBox></S.Field>
      </S.Options>
      <S.Hint>Inclui todos os bens da Catedral na categoria escolhida, independentemente da busca por nome e da página atual.</S.Hint>
      {feedback && <S.Feedback $error={feedback.error} role={feedback.error ? "alert" : "status"}>{feedback.message}</S.Feedback>}
    </S.Content>
  </OrganizationDialogContents>;
}
