"use client";

import { Download, FileText, Package, Pencil, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ResultsSkeleton } from "@/components/ui/results-skeleton";
import { loadOrganizationDialog } from "@/modules/organization/components/load-organization-dialog";
import { OrganizationDialogShell, PendingOrganizationDialog } from "@/modules/organization/components/organization-dialog-frame";
import { useOrganizationResult } from "@/modules/organization/hooks/use-organization-result";
import type { AssetReadResult, AssetRecord } from "../services/asset.service";
import type { AssetFilters, AssetListItem, AssetPageResult } from "../validations/asset-page.schemas";
import type { AssetScope } from "../validations/asset.schemas";
import type { AssetDraft } from "../utils/asset-fields";
import { formatAssetNumber } from "../utils/asset-format";
import styles from "./asset-dialog.module.css";

export type AssetTarget = { mode: "create" } | {
  mode: "view" | "edit"; item: AssetListItem; response: Promise<AssetReadResult>;
};

export type AssetDialogProps = {
  target: AssetTarget;
  scope: AssetScope;
  filters: AssetFilters;
  canManage: boolean;
  canExport: boolean;
  onEdit: () => void;
  onClose: () => void;
  onRetry: () => void;
  onSaved: (page: AssetPageResult, values: AssetDraft) => void;
};

function renderContent(_: AssetDialogProps, content: ReactNode, retry?: () => void) {
  return content ?? <PendingOrganizationDialog phase="code" retry={retry} />;
}

const { Dialog: AssetDetails, preload: prepareDetails } = loadOrganizationDialog<AssetDialogProps & { record: AssetRecord }>(
  "Detalhes do bem", () => import("./asset-dialog-content").then(module => module.AssetDetails), renderContent,
);
const { Dialog: AssetForm, preload: prepareForm } = loadOrganizationDialog<AssetDialogProps & { record: AssetRecord | null }>(
  "Cadastro de bem", () => import("./asset-form").then(module => module.AssetForm), renderContent,
);

export { prepareDetails, prepareForm };

export type AssetReportProps = {
  scope: AssetScope;
  initialCategory: AssetFilters["category"];
  onClose: () => void;
};

export const { Dialog: AssetReportDialog, preload: prepareReport } = loadOrganizationDialog<AssetReportProps>(
  "Relatório de bens", () => import("./asset-report-modal").then(module => module.AssetReportModal),
  ({ onClose }, content, retry) => <OrganizationDialogShell
    title="Relatório de bens" description="Escolha a categoria e o formato do arquivo."
    icon={<FileText size={22} />} size="md" className={styles.dialog} onClose={onClose} retry={retry}
    pendingFooter={<Button disabled><Download size={16} />Baixar PDF</Button>}
    renderSkeleton={() => <ResultsSkeleton label="Carregando opções do relatório" columns={2} rows={1} />}>
    {content}
  </OrganizationDialogShell>,
);

function ExistingAsset(props: AssetDialogProps & { target: Exclude<AssetTarget, { mode: "create" }> }) {
  const result = useOrganizationResult(props.target.response);
  if (result.status === "loading") return <PendingOrganizationDialog phase="data" />;
  if (result.status === "error") return <PendingOrganizationDialog error={result.message} retry={props.onRetry} />;
  return props.target.mode === "view" || !props.canManage
    ? <AssetDetails {...props} record={result.data} />
    : <AssetForm {...props} record={result.data} />;
}

export function AssetDialog(props: AssetDialogProps) {
  const { target, onClose } = props;
  const details = target.mode === "view";
  const creating = target.mode === "create";
  const Icon = details ? Package : creating ? Plus : Pencil;
  return <OrganizationDialogShell
    title={details ? "Detalhes do bem" : creating ? "Novo bem" : "Editar bem"}
    description={creating ? "Cadastre um bem da Catedral." : formatAssetNumber(target.item.assetNumber) + " · Catedral"}
    icon={<Icon size={22} />} size={details ? "xl" : "lg"} className={styles.dialog}
    pendingFooter={<Button variant="outline" onClick={onClose}>Fechar</Button>}
    renderSkeleton={() => <ResultsSkeleton label="Carregando cadastro" columns={2} rows={4} />}
    onClose={onClose}>
    {creating ? <AssetForm {...props} record={null} /> : <ExistingAsset {...props} target={target} />}
  </OrganizationDialogShell>;
}
