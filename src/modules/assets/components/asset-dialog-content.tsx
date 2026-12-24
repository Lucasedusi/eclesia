"use client";

import { Boxes, CircleDollarSign, ClipboardList, Package, Pencil, Printer, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReportDownload } from "@/lib/use-report-download";
import { Feedback } from "@/modules/organization/components/region-report.styles";
import { OrganizationDialogContents } from "@/modules/organization/components/organization-dialog-frame";
import { DetailSectionHeading } from "@/modules/organization/components/organization-detail-section-heading";
import * as D from "@/modules/organization/components/organization-details.styles";
import { ASSET_CATEGORIES } from "../constants/assets";
import type { AssetRecord } from "../services/asset.service";
import { assetCharacteristics, assetTotal, fieldLabel, type AssetField } from "../utils/asset-fields";
import { formatAssetAmount } from "../utils/asset-format";
import { prepareForm, type AssetDialogProps } from "./asset-dialog";
import styles from "./asset-dialog.module.css";

export function AssetDetails({
  record, scope, canExport, canManage, onEdit, onClose, onRetry,
}: AssetDialogProps & { record: AssetRecord }) {
  const { feedback, busy, download } = useReportDownload<{ format: "pdf" }>({
    endpoint: "/api/assets/pdf", filenamePrefix: "patrimonio",
    successMessage: "Ficha pronta. O download foi iniciado.",
  });
  function print() {
    void download({ format: "pdf" }, {
      headers: { "X-Asset-Access": scope.accessId, "X-Asset-Headquarters": scope.headquartersId },
      body: { id: record.id, revision: record.revision },
    });
  }
  const stale = feedback?.status === 409;
  const v = record.values;
  const category = v.category && ASSET_CATEGORIES[v.category];
  const total = assetTotal(v.unit_value, v.quantity);
  const specific = assetCharacteristics(v);
  function item(key: AssetField) {
    return <D.InfoItem key={key}><dt>{fieldLabel(key, v)}</dt><dd>{v[key]}</dd></D.InfoItem>;
  }
  return <OrganizationDialogContents busy={busy} footer={<div className={styles.reportFooter}>
    {feedback && <Feedback $error={feedback.error} role={feedback.error ? "alert" : "status"}>{feedback.message}</Feedback>}
    <D.FooterActions>
      {stale ? <Button onClick={onRetry}>Recarregar ficha</Button>
        : canExport ? <Button variant="outline" loading={busy} disabled={busy} onClick={print}>
          <Printer size={15} /> Imprimir / PDF
        </Button> : <Button variant="outline" onClick={onClose}>Fechar</Button>}
      {canManage && !stale && <Button disabled={busy} onPointerEnter={prepareForm} onFocus={prepareForm} onClick={onEdit}>
        <Pencil size={15} /> Editar bem
      </Button>}
    </D.FooterActions>
  </div>}>
    <D.Content className={styles.details}>
      <D.SummaryGrid>
        <D.SummaryCard $tone="primary"><span><Package /></span>
          <div><strong>{category}</strong><small>Categoria</small></div>
        </D.SummaryCard>
        <D.SummaryCard $tone="neutral"><span><Boxes /></span>
          <div><strong>{Number(v.quantity).toLocaleString("pt-BR")}</strong><small>Quantidade</small></div>
        </D.SummaryCard>
        <D.SummaryCard $tone="success"><span><CircleDollarSign /></span>
          <div><strong>{total && formatAssetAmount(total)}</strong><small>Valor total{v.is_estimated && " · Estimado"}</small></div>
        </D.SummaryCard>
      </D.SummaryGrid>
      <D.Section>
        <D.SectionHeader><DetailSectionHeading title={v.name} subtitle="Identificação e localização" icon={<Tag />} /></D.SectionHeader>
        <D.InfoGrid $columns={2}>
          <D.InfoItem><dt>{fieldLabel("location", v)}</dt><dd>{v.location || "Não informado"}</dd></D.InfoItem>
          <D.InfoItem><dt>{fieldLabel("unit_value", v)}</dt><dd>R$ {v.unit_value}{v.is_estimated && " (estimado)"}</dd></D.InfoItem>
          {v.acquired_on && <D.InfoItem><dt>Data de aquisição</dt><dd>{v.acquired_on.split("-").reverse().join("/")}</dd></D.InfoItem>}
        </D.InfoGrid>
      </D.Section>
      {specific.length > 0 && <D.Section>
        <D.SectionHeader><DetailSectionHeading title="Características" subtitle={category} icon={<ClipboardList />} /></D.SectionHeader>
        <D.InfoGrid $columns={2}>{specific.map(item)}</D.InfoGrid>
      </D.Section>}
      {v.notes && <D.Section>
        <D.SectionHeader><h3>Observações</h3></D.SectionHeader>
        <D.Notes>{v.notes}</D.Notes>
      </D.Section>}
    </D.Content>
  </OrganizationDialogContents>;
}
