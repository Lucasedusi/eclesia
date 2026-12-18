"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Church,
  EllipsisVertical,
  Eye,
  FileChartColumn,
  Network,
  Paperclip,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { openRowDetails } from "@/components/ui/open-row-details";
import { ResultsSkeleton } from "@/components/ui/results-skeleton";
import { Button } from "@/components/ui/button";
import { positionAnchoredMenu } from "@/components/ui/menu-position";
import { Modal, ModalLoading } from "@/components/ui/modal";
import { Toast, ToastViewport } from "@/components/ui/toast";
import {
  changeCongregationStatusAction,
  getCongregationForEditAction,
  changePositionStatusAction,
  changeRegionStatusAction,
} from "../actions/organization.actions";
import type {
  CongregationItem,
  CongregationListItem,
  OrganizationOption,
  OrganizationActionState,
  OrganizationData,
  OrganizationStatus,
  OrganizationTab,
  PositionItem,
  PositionPage,
  RegionItem,
} from "../types/organization.types";
import { rankByMembers } from "../utils/member-ranking";
import { useMemberRanking } from "../hooks/use-member-ranking";
import { usePositionPage } from "../hooks/use-position-page";
import { getRegionDetailsAction, getCongregationDetailsAction } from "../actions/organization-details.actions";
import { loadOrganizationDialog } from "./load-organization-dialog";
import { OrganizationReportFrame } from "./organization-report-frame";
import { OrganizationDialogFrame } from "./organization-dialog-frame";
import type { CongregationFormTarget } from "./congregation-form";
import { reportRegionListReady } from "../utils/organization-timings";
import type { OrganizationDetailsTarget, OrganizationDetailsRequest, RegionDetailsRequest } from "./organization-details-modal";
import { getOrganizationActionLayout } from "../utils/organization-action-policy";
import * as S from "./organization.styles";

const { Dialog: CongregationForm, preload: prepareCongregationForm } = loadOrganizationDialog(
  "Cadastro de Congregação",
  () => import("./congregation-form").then((module) => module.CongregationForm),
  ({ target, onClose }, view, retry) => (
    <OrganizationDialogFrame kind="congregationForm" onClose={onClose} creating={target === "new"}
      headquarters={target !== "new" && target.isHeadquarters} retry={retry}>{view}</OrganizationDialogFrame>
  ),
);
const CongregationDocumentsModal = dynamic(
  () => import("./congregation-documents-modal").then((module) => module.CongregationDocumentsModal),
  {
    loading: () => (
      <ModalLoading
        title="Preparando documentos"
        description="Carregando o arquivo da Congregação."
      />
    ),
  },
);
const DeleteConfirmationModal = dynamic(
  () => import("./delete-confirmation-modal").then((module) => module.DeleteConfirmationModal),
  { loading: () => <ModalLoading title="Preparando confirmação" /> },
);
const { Dialog: CongregationDetailsModal, preload: prepareCongregationDetailsModal } = loadOrganizationDialog(
  "Detalhes da Congregação",
  () => import("./organization-details-modal").then((module) => module.CongregationDetailsModal),
  ({ target, onClose, canManage, canExport, canViewDocuments }, view, retry) => (
    <OrganizationDialogFrame kind="congregationDetails" onClose={onClose} recordName={target.name}
      canManage={canManage} canExport={canExport} canViewDocuments={canViewDocuments} retry={retry}>{view}</OrganizationDialogFrame>
  ),
);
const { Dialog: RegionDetailsModal, preload: prepareRegionDetailsModal } = loadOrganizationDialog(
  "Detalhes da Regional",
  () => import("./organization-details-modal").then((module) => module.RegionDetailsModal),
  ({ target, onClose, canManage, canExport }, view, retry) => (
    <OrganizationDialogFrame kind="regionDetails" onClose={onClose} recordName={target.name}
      canManage={canManage} canExport={canExport} count={target.congregationCount} retry={retry}>{view}</OrganizationDialogFrame>
  ),
);
const { Dialog: CongregationReportModal } = loadOrganizationDialog(
  "Relatórios de congregações",
  () => import("./congregation-report-modal").then((module) => module.CongregationReportModal),
  ({ onClose }, view, retry) => <OrganizationReportFrame kind="congregations" onClose={onClose} retry={retry}>{view}</OrganizationReportFrame>,
);
const { Dialog: RegionReportModal } = loadOrganizationDialog(
  "Relatórios de regionais",
  () => import("./region-report-modal").then((module) => module.RegionReportModal),
  ({ onClose }, view, retry) => <OrganizationReportFrame kind="regions" onClose={onClose} retry={retry}>{view}</OrganizationReportFrame>,
);
const { Dialog: PositionForm, preload: preparePositionForm } = loadOrganizationDialog(
  "Cadastro de Cargo",
  () => import("./position-form").then((module) => module.PositionForm),
);
const { Dialog: RegionForm, preload: prepareRegionForm } = loadOrganizationDialog(
  "Cadastro de Regional",
  () => import("./region-form").then((module) => module.RegionForm),
  ({ region, onClose }, view, retry) => (
    <OrganizationDialogFrame kind="regionForm" onClose={onClose} creating={!region} retry={retry}>{view}</OrganizationDialogFrame>
  ),
);

const prepareEditor = {
  region: prepareRegionForm,
  congregation: prepareCongregationForm,
  position: preparePositionForm,
};
const prepareDetails = {
  region: prepareRegionDetailsModal,
  congregation: prepareCongregationDetailsModal,
  position: undefined,
};

type ToastState = { title: string; description?: string; variant: "success" | "danger" };
type ActionMenuState = {
  anchorLeft: number;
  anchorRight: number;
  anchorTop: number;
  anchorBottom: number;
  left?: number;
  top?: number;
};
type DeleteTarget =
  | { kind: "region"; id: string; name: string; details: string }
  | { kind: "congregation"; id: string; name: string; details: string }
  | { kind: "position"; id: string; name: string; details: string };

const PAGE_SIZE = 20;

const descriptions: Record<OrganizationTab, { title: string; text: string; empty: string }> = {
  regions: {
    title: "Regionais",
    text: "Gerencie as regionais e suas congregações.",
    empty: "Nenhuma regional cadastrada ainda.",
  },
  congregations: {
    title: "Congregações",
    text: "Gerencie suas congregações e seus dirigentes.",
    empty: "Nenhuma congregação cadastrada ainda.",
  },
  positions: {
    title: "Cargos",
    text: "Organize os cargos dos membros.",
    empty: "Nenhum cargo cadastrado ainda.",
  },
};

function normalize(value: string | null | undefined) {
  return (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(value));
}

function Status({ value }: { value: OrganizationStatus }) {
  return <S.StatusBadge $status={value}>{value === "ACTIVE" ? "Ativo" : "Inativo"}</S.StatusBadge>;
}

export function OrganizationStats({ data }: { data: OrganizationData }) {
  const stats = [
    { icon: Network, label: "Regionais ativas", value: data.stats.activeRegions, tone: "primary" as const },
    { icon: Church, label: "Congregações ativas", value: data.stats.activeCongregations, tone: "success" as const },
    { icon: Power, label: "Congregações inativas", value: data.stats.inactiveCongregations, tone: "neutral" as const },
  ];

  return (
    <S.Stats aria-label="Resumo da estrutura eclesiástica">
      {stats.map(({ icon: Icon, label, value, tone }) => (
        <S.Stat key={label} $tone={tone}>
          <span><Icon size={19} /></span>
          <div><strong>{value}</strong><small>{label}</small></div>
        </S.Stat>
      ))}
    </S.Stats>
  );
}

export function OrganizationManagement({ data, activeTab, initialPositions }: {
  data: OrganizationData; activeTab: OrganizationTab; initialPositions?: PositionPage | null;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [region, setRegion] = useState("ALL");
  const [congregationType, setCongregationType] = useState("ALL");
  const [sort, setSort] = useState("ORDER");
  const [page, setPage] = useState(1);
  const positions = usePositionPage(initialPositions, search, status, sort, page);
  const ranking = useMemberRanking(data, activeTab, sort === "MEMBERS_DESC");
  const counts = ranking.counts;
  const reloadPositions = positions.reload;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [regionForm, setRegionForm] = useState<RegionItem | "new" | null>(null);
  const [congregationForm, setCongregationForm] = useState<CongregationFormTarget | null>(null);
  const [congregationDocuments, setCongregationDocuments] = useState<OrganizationOption | null>(null);
  const [regionDetails, setRegionDetails] = useState<RegionDetailsRequest | null>(null);
  const [congregationReport, setCongregationReport] = useState(false);
  const [regionReport, setRegionReport] = useState(false);
  const [congregationDetails, setCongregationDetails] = useState<OrganizationDetailsRequest<CongregationItem> | null>(null);
  const [positionDetails, setPositionDetails] = useState<PositionItem | null>(null);
  const [positionForm, setPositionForm] = useState<PositionItem | "new" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((state: OrganizationActionState) => {
    setToast({
      title: state.status === "success" ? "Alteração concluída" : "Não foi possível concluir",
      description: state.message,
      variant: state.status === "success" ? "success" : "danger",
    });
  }, []);

  const formError = useCallback((message: string) => {
    setToast({ title: "Não foi possível concluir", description: message, variant: "danger" });
  }, []);

  const regionSuccess = useCallback((message: string) => {
    setRegionForm(null);
    notify({ status: "success", message });
  }, [notify]);

  const congregationSuccess = useCallback((message: string) => {
    setCongregationForm(null);
    notify({ status: "success", message });
  }, [notify]);

  const positionSuccess = useCallback((message: string) => {
    setPositionForm(null);
    reloadPositions();
    notify({ status: "success", message });
  }, [notify, reloadPositions]);

  const visibleItems = useMemo(() => {
    const needle = normalize(search.trim());
    if (activeTab === "regions") {
      const items = data.regions
        .filter((item) => status === "ALL" || item.status === status)
        .filter((item) => !needle || normalize([item.name, item.coordinatorName, item.description].join(" ")).includes(needle));
      if (sort === "MEMBERS_DESC") return counts ? rankByMembers(items, counts) : [];
      return items.sort((a, b) => sort === "NAME" ? a.name.localeCompare(b.name, "pt-BR") : sort === "CREATED" ? b.createdAt.localeCompare(a.createdAt) : a.displayOrder - b.displayOrder || a.name.localeCompare(b.name, "pt-BR"));
    }
    if (activeTab === "congregations") {
      const items = data.congregations
        .filter((item) => status === "ALL" || item.status === status)
        .filter((item) => region === "ALL" || (region === "NONE" ? !item.regionId : item.regionId === region))
        .filter((item) => congregationType === "ALL" || (congregationType === "HEADQUARTERS" ? item.isHeadquarters : !item.isHeadquarters))
        .filter((item) => !needle || normalize([item.name, item.code, item.pastorName, item.city, item.regionName ?? (item.regionId ? "Regional indisponível" : "Sem regional")].join(" ")).includes(needle));
      if (sort === "MEMBERS_DESC") return counts ? rankByMembers(items, counts) : [];
      return items.sort((a, b) => sort === "NAME" ? a.name.localeCompare(b.name, "pt-BR") : sort === "REGION" ? (a.regionName ?? "zzz").localeCompare(b.regionName ?? "zzz", "pt-BR") : sort === "CREATED" ? b.createdAt.localeCompare(a.createdAt) : a.displayOrder - b.displayOrder || a.name.localeCompare(b.name, "pt-BR"));
    }
    return [];
  }, [activeTab, congregationType, counts, data, region, search, sort, status]);

  const total = positions.data?.total ?? visibleItems.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = positions.data?.page ?? Math.min(page, totalPages);
  const pagedItems = positions.data?.items ?? visibleItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const canManage = activeTab === "regions" ? data.management.regions : activeTab === "congregations" ? data.management.congregations : data.management.positions;

  async function changeStatus(kind: DeleteTarget["kind"], id: string, current: OrganizationStatus) {
    setBusyId(id);
    const next = current === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const action = kind === "region" ? changeRegionStatusAction : kind === "congregation" ? changeCongregationStatusAction : changePositionStatusAction;
    const state = await action({ id, status: next });
    setBusyId(null);
    if (kind === "position" && state.status === "success") positions.reload();
    notify(state);
  }

  function openRegionDetails({ id, name, congregationCount }: OrganizationDetailsTarget & { congregationCount?: number }) {
    prepareRegionDetailsModal();
    const result = getRegionDetailsAction(id).catch(() => ({
      status: "error" as const,
      message: "Não foi possível carregar a Regional. Tente novamente.",
    }));
    setRegionDetails({ id, name, congregationCount, result });
  }

  function openCongregationDetails({ id, name }: OrganizationDetailsTarget) {
    prepareCongregationDetailsModal();
    const result = getCongregationDetailsAction(id).catch(() => ({
      status: "error" as const,
      message: "Não foi possível carregar a Congregação. Tente novamente.",
    }));
    setCongregationDetails({ id, name, result });
  }

  function editCongregation(item: CongregationListItem) {
    prepareCongregationForm();
    setCongregationForm({
      startedAt: performance.now(),
      isHeadquarters: item.isHeadquarters,
      result: getCongregationForEditAction(item.id).catch(() => ({
        status: "error" as const, message: "Não foi possível carregar a Congregação para edição.",
      })),
    });
  }

  useLayoutEffect(() => {
    if (activeTab === "regions") reportRegionListReady();
  }, [activeTab]);

  function openCreate() {
    if (activeTab === "regions") setRegionForm("new");
    else if (activeTab === "congregations") setCongregationForm("new");
    else setPositionForm("new");
  }

  const hasActiveFilters =
    Boolean(search) ||
    status !== "ALL" ||
    region !== "ALL" ||
    congregationType !== "ALL" ||
    sort !== "ORDER";

  function resetFilters() {
    setSearch("");
    setStatus("ALL");
    setRegion("ALL");
    setCongregationType("ALL");
    setSort("ORDER");
    setPage(1);
  }

  return (
    <S.Module>
      <OrganizationStats data={data} />
      <S.Panel>
        <S.PanelHeader>
          <div><h2>{descriptions[activeTab].title}</h2><p>{descriptions[activeTab].text}</p></div>
          <S.HeaderActions>
            {activeTab === "regions" && data.management.regionReports ? <S.ReportButton disabled={ranking.loading || ranking.error} variant="outline" title="Relatório" onClick={() => setRegionReport(true)}><FileChartColumn size={17} aria-hidden="true" />Relatório</S.ReportButton> : null}
            {activeTab === "congregations" && data.management.congregationReports ? <S.ReportButton disabled={ranking.loading || ranking.error} variant="outline" title="Relatório" onClick={() => setCongregationReport(true)}><FileChartColumn size={17} aria-hidden="true" />Relatório</S.ReportButton> : null}
            {canManage ? <Button onClick={openCreate}><Plus size={15} /> Novo cadastro</Button> : null}
          </S.HeaderActions>
        </S.PanelHeader>
        <S.Toolbar $memberOrder={ranking.allowed} $filterCount={activeTab === "congregations" ? 4 : 2}>
          <S.Search><Search aria-hidden="true" /><S.Control aria-label={`Buscar em ${descriptions[activeTab].title}`} placeholder={activeTab === "congregations" ? "Nome ou código" : "Buscar por nome ou identificação..."} maxLength={activeTab === "positions" ? 300 : undefined} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></S.Search>
          <S.SelectControl aria-label="Filtrar por status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="ALL">Todos os status</option><option value="ACTIVE">Ativos</option><option value="INACTIVE">Inativos</option>
          </S.SelectControl>
          {activeTab === "congregations" ? (
            <>
              <S.SelectControl aria-label="Filtrar por regional" value={region} onChange={(event) => { setRegion(event.target.value); setPage(1); }}>
                <option value="ALL">Todas as regionais</option><option value="NONE">Sem regional</option>{data.regions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </S.SelectControl>
              <S.SelectControl aria-label="Filtrar por tipo" value={congregationType} onChange={(event) => { setCongregationType(event.target.value); setPage(1); }}>
                <option value="ALL">Todos os tipos</option><option value="HEADQUARTERS">Somente Sede</option><option value="CONGREGATION">Congregações</option>
              </S.SelectControl>
            </>
          ) : (
            <S.SelectControl aria-label="Ordenar resultados" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
              <option value="ORDER">Ordem de exibição</option><option value="NAME">Nome (A–Z)</option><option value="CREATED">Mais recentes</option>
              {ranking.allowed && <option value="MEMBERS_DESC">Membros — Maior ao menor</option>}
            </S.SelectControl>
          )}
          {activeTab === "congregations" ? (
            <S.SelectControl aria-label="Ordenar resultados" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
              <option value="ORDER">Ordem de exibição</option><option value="NAME">Nome (A–Z)</option><option value="REGION">Regional</option><option value="CREATED">Mais recentes</option>
              {ranking.allowed && <option value="MEMBERS_DESC">Membros — Maior ao menor</option>}
            </S.SelectControl>
          ) : null}
          <S.ResetFiltersButton
            type="button"
            title="Limpar filtros"
            aria-label={`Limpar filtros de ${descriptions[activeTab].title}`}
            disabled={!hasActiveFilters}
            onClick={resetFilters}
          >
            <RotateCcw aria-hidden="true" />
          </S.ResetFiltersButton>
        </S.Toolbar>

        {ranking.error ? (
          <S.Empty role="alert">
            <p>Não foi possível conferir o total de membros.</p>
            <Button variant="outline" onClick={ranking.retry}>Tentar novamente</Button>
          </S.Empty>
        ) : ranking.loading ? (
          <ResultsSkeleton label="Conferindo totais de membros" columns={6} />
        ) : positions.loading ? (
          <ResultsSkeleton label="Atualizando cargos" columns={7} />
        ) : positions.error ? (
          <S.Empty role="alert">
            <p>{positions.error}</p>
            <Button variant="outline" onClick={positions.reload}>Tentar novamente</Button>
          </S.Empty>
        ) : pagedItems.length === 0 ? (
          <S.Empty>
            <span>{activeTab === "regions" ? <Network /> : activeTab === "congregations" ? <Church /> : <BadgeCheck />}</span>
            <h3>{total === 0 && !search && status === "ALL" ? descriptions[activeTab].empty : "Nenhum resultado encontrado"}</h3>
            <p>{search || status !== "ALL" || region !== "ALL" || congregationType !== "ALL" ? "Ajuste os filtros ou tente uma busca diferente." : "Use o botão de novo cadastro para começar a organizar a estrutura da igreja."}</p>
            {canManage && !search ? <Button onClick={openCreate}><Plus size={15} /> Novo cadastro</Button> : null}
          </S.Empty>
        ) : (
          <>
            {activeTab === "regions" && <RegionTable items={pagedItems as RegionItem[]} canManage={canManage} busyId={busyId} onEdit={setRegionForm} onStatus={(item) => changeStatus("region", item.id, item.status)} onDelete={setDeleteTarget} onDetails={openRegionDetails} />}
            {activeTab === "congregations" && <CongregationTable items={pagedItems as CongregationListItem[]} canManage={canManage} canViewDocuments={data.management.congregationDocumentsView} busyId={busyId} onEdit={editCongregation} onStatus={(item) => changeStatus("congregation", item.id, item.status)} onDelete={setDeleteTarget} onDocuments={setCongregationDocuments} onDetails={openCongregationDetails} />}
            {activeTab === "positions" && <PositionTable items={pagedItems as PositionItem[]} canManage={canManage} busyId={busyId} onEdit={setPositionForm} onStatus={(item) => changeStatus("position", item.id, item.status)} onDelete={setDeleteTarget} onDetails={setPositionDetails} />}
            <S.Pagination>
              <span>{total} registro{total === 1 ? "" : "s"} · Página {safePage} de {totalPages}</span>
              <div><button type="button" aria-label="Página anterior" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}><ChevronLeft /></button><button type="button" aria-label="Próxima página" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}><ChevronRight /></button></div>
            </S.Pagination>
          </>
        )}
      </S.Panel>

      {regionDetails ? <RegionDetailsModal key={regionDetails.id} target={regionDetails} onPrepareEdit={prepareRegionForm} onRetry={() => openRegionDetails(regionDetails)} canManage={data.management.regions} canExport={data.management.regionReports} onClose={() => setRegionDetails(null)} onEdit={(item) => { setRegionDetails(null); setRegionForm(item); }} onOpenCongregation={(target) => { setRegionDetails(null); openCongregationDetails(target); }} /> : null}
      {regionReport ? <RegionReportModal regions={data.regions} filters={{ search, status, sort }} onClose={() => setRegionReport(false)} /> : null}
      {congregationReport ? <CongregationReportModal filters={{ search, status, sort, region, congregationType }} onClose={() => setCongregationReport(false)} /> : null}
      {congregationDetails ? <CongregationDetailsModal key={congregationDetails.id} onPrepareEdit={prepareCongregationForm} onRetry={() => openCongregationDetails(congregationDetails)} canExport={data.management.congregationReports} target={congregationDetails} canManage={data.management.congregations} canViewDocuments={data.management.congregationDocumentsView} onClose={() => setCongregationDetails(null)} onEdit={(item) => { setCongregationDetails(null); setCongregationForm(item); }} onOpenDocuments={(item) => { setCongregationDetails(null); setCongregationDocuments(item); }} /> : null}
      {positionDetails ? <Modal open size="sm" title="Detalhes do Cargo" description="Informações cadastradas no catálogo eclesiástico." icon={<BadgeCheck />} onClose={() => setPositionDetails(null)} footer={<S.DetailFooter><Button variant="outline" onClick={() => setPositionDetails(null)}>Fechar</Button>{canManage ? <Button onPointerEnter={preparePositionForm} onFocus={preparePositionForm} onClick={() => { setPositionDetails(null); setPositionForm(positionDetails); }}><Pencil size={15} />Editar Cargo</Button> : null}</S.DetailFooter>}><S.PositionDetailsGrid><div><small>Nome do Cargo</small><strong>{positionDetails.name}</strong></div><div><small>Forma feminina</small><strong>{positionDetails.femaleName || "Não informada"}</strong></div><div><small>Abreviação</small><strong>{positionDetails.abbreviation || "Não informada"}</strong></div><div><small>Abreviação feminina</small><strong>{positionDetails.femaleAbbreviation || "Não informada"}</strong></div><div><small>Ordem de exibição</small><strong>{positionDetails.displayOrder}</strong></div><div><small>Situação</small><Status value={positionDetails.status} /></div><div data-wide><small>Descrição</small><strong>{positionDetails.description || "Sem descrição"}</strong></div><div><small>Criação</small><strong>{formatDate(positionDetails.createdAt)}</strong></div><div><small>Última atualização</small><strong>{formatDate(positionDetails.updatedAt)}</strong></div></S.PositionDetailsGrid></Modal> : null}
      {regionForm ? <RegionForm region={regionForm === "new" ? null : regionForm} onClose={() => setRegionForm(null)} onSuccess={regionSuccess} onError={formError} /> : null}
      {congregationForm ? <CongregationForm target={congregationForm} regions={data.activeRegionOptions} onClose={() => setCongregationForm(null)} onSuccess={congregationSuccess} onError={formError} /> : null}
      {congregationDocuments ? <CongregationDocumentsModal congregation={congregationDocuments} canManage={data.management.congregationDocumentsManage} onClose={() => setCongregationDocuments(null)} onResult={notify} /> : null}
      {positionForm ? <PositionForm position={positionForm === "new" ? null : positionForm} onClose={() => setPositionForm(null)} onSuccess={positionSuccess} onError={formError} /> : null}
      {deleteTarget ? <DeleteConfirmationModal kind={deleteTarget.kind} id={deleteTarget.id} name={deleteTarget.name} onClose={() => setDeleteTarget(null)} onResult={(state) => { if (state.status === "success") { if (deleteTarget.kind === "position") positions.reload(); setDeleteTarget(null); } notify(state); }} /> : null}
      {toast ? <ToastViewport><Toast title={toast.title} description={toast.description} variant={toast.variant} onClose={() => setToast(null)} /></ToastViewport> : null}
    </S.Module>
  );
}

type CommonTableProps<T> = { items: T[]; canManage: boolean; busyId: string | null; onEdit: (item: T) => void; onStatus: (item: T) => void; onDelete: (target: DeleteTarget) => void; onDetails?: (item: T) => void };

function Actions({ item, kind, canManage, busy, protectedItem = false, onDetails, onEdit, onStatus, onDelete, onDocuments }: { item: RegionItem | CongregationListItem | PositionItem; kind: DeleteTarget["kind"]; canManage: boolean; busy: boolean; protectedItem?: boolean; onDetails?: () => void; onEdit: () => void; onStatus: () => void; onDelete: () => void; onDocuments?: () => void }) {
  const [menu, setMenu] = useState<ActionMenuState | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const layout = getOrganizationActionLayout({
    canManage,
    canViewDetails: Boolean(onDetails),
    canViewDocuments: Boolean(onDocuments),
    protectedItem,
  });

  useEffect(() => {
    if (!menu) return;
    const close = (event?: Event) => {
      if (event?.type === "scroll") {
        // A delayed scroll event from revealing the action must not dismiss a stationary menu.
        const anchor = menuButtonRef.current?.getBoundingClientRect();
        if (anchor && Math.abs(anchor.left - menu.anchorLeft) < 1 && Math.abs(anchor.bottom - menu.anchorBottom) < 1) return;
      }
      if (event instanceof MouseEvent && menuRef.current?.contains(event.target as Node)) return;
      if (event instanceof MouseEvent && menuButtonRef.current?.contains(event.target as Node)) return;
      setMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(null);
        menuButtonRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [menu]);

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const menuRect = menuRef.current.getBoundingClientRect();
    const { left, top } = positionAnchoredMenu(
      { left: menu.anchorLeft, right: menu.anchorRight, top: menu.anchorTop, bottom: menu.anchorBottom },
      { width: menuRect.width, height: menuRect.height },
      { width: window.innerWidth, height: window.innerHeight },
    );
    if (menu.left === left && menu.top === top) return;
    setMenu((current) => current ? { ...current, left, top } : null);
  }, [menu]);

  if (!layout.showDetails && !layout.showEdit && !layout.showOverflow) return null;

  const runMenuAction = (action: () => void) => {
    setMenu(null);
    action();
  };

  return <>
    <S.RowActions>
      {layout.showDetails && onDetails ? <S.IconButton type="button" data-row-details title="Ver detalhes" aria-label={`Ver detalhes de ${item.name}`} onPointerEnter={prepareDetails[kind]} onFocus={prepareDetails[kind]} onClick={onDetails} disabled={busy}><Eye /></S.IconButton> : null}
      {layout.showEdit ? <S.IconButton type="button" title="Editar" aria-label={`Editar ${item.name}`} onPointerEnter={prepareEditor[kind]} onFocus={prepareEditor[kind]} onClick={onEdit} disabled={busy}><Pencil /></S.IconButton> : null}
      {layout.showOverflow ? <S.IconButton ref={menuButtonRef} type="button" title="Outras ações" aria-label={`Outras ações de ${item.name}`} aria-haspopup="menu" aria-expanded={Boolean(menu)} onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); setMenu((current) => current ? null : { anchorLeft: rect.left, anchorRight: rect.right, anchorTop: rect.top, anchorBottom: rect.bottom }); }} disabled={busy}>{busy ? <S.InlineSpinner /> : <EllipsisVertical />}</S.IconButton> : null}
    </S.RowActions>
    {menu && typeof document !== "undefined" ? createPortal(<S.ActionMenu ref={menuRef} role="menu" style={{ left: menu.left ?? menu.anchorLeft, top: menu.top ?? menu.anchorBottom + 4, visibility: menu.left === undefined ? "hidden" : "visible" }}>
      {layout.showDocuments && onDocuments ? <button type="button" role="menuitem" onClick={() => runMenuAction(onDocuments)}><Paperclip />Documentos</button> : null}
      {layout.showStatus ? <button type="button" role="menuitem" onClick={() => runMenuAction(onStatus)}><Power />{item.status === "ACTIVE" ? "Inativar" : "Ativar"}</button> : null}
      {layout.showArchive ? <button type="button" role="menuitem" data-danger onClick={() => runMenuAction(onDelete)}><Trash2 />Arquivar</button> : null}
    </S.ActionMenu>, document.body) : null}
  </>;
}

function RegionTable({ items, canManage, busyId, onEdit, onStatus, onDelete, onDetails }: CommonTableProps<RegionItem> & { onDetails: (item: RegionItem) => void }) {
  return <><S.TableWrap><S.Table><thead><tr><th>Regional</th><th>Coordenação</th><th>Congregações</th>{items[0]?.memberCount !== undefined && <th>Membros</th>}<th>Status</th><th>Ações</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} onClick={openRowDetails}><td><S.PrimaryCell><strong><Network size={14} />{item.name}</strong><small>{item.description || "Sem descrição"}</small></S.PrimaryCell></td><td>{item.coordinatorName || "Não informado"}<br /><small>{item.coordinatorPhone || ""}</small></td><td>{item.congregationCount} total · {item.activeCongregationCount} ativa{item.activeCongregationCount === 1 ? "" : "s"}</td>{item.memberCount !== undefined && <td><strong>{item.memberCount}</strong></td>}<td><Status value={item.status} /></td><td data-row-actions><Actions item={item} kind="region" canManage={canManage} busy={busyId === item.id} onDetails={() => onDetails(item)} onEdit={() => onEdit(item)} onStatus={() => onStatus(item)} onDelete={() => onDelete({ kind: "region", id: item.id, name: item.name, details: "A regional só pode ser arquivada quando não houver congregações vinculadas." })} /></td></tr>)}</tbody></S.Table></S.TableWrap><MobileRows items={items} canManage={canManage} busyId={busyId} kind="region" onEdit={onEdit} onStatus={onStatus} onDelete={onDelete} onDetails={onDetails} /></>;
}

function CongregationTable({ items, canManage, canViewDocuments, busyId, onEdit, onStatus, onDelete, onDocuments, onDetails }: CommonTableProps<CongregationListItem> & { canViewDocuments: boolean; onDocuments: (item: CongregationListItem) => void; onDetails: (item: CongregationListItem) => void }) {
  return <><S.TableWrap><S.Table><thead><tr><th>Congregação</th><th>Dirigente</th><th>Localidade</th>{items[0]?.memberCount !== undefined && <th>Membros</th>}<th>Status</th><th>Ações</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} onClick={openRowDetails}><td><S.PrimaryCell><strong><Church size={14} />{item.name}{item.isHeadquarters && <S.HeadquartersBadge>Sede</S.HeadquartersBadge>}</strong><small>{item.regionName || "Sem regional"}</small></S.PrimaryCell></td><td><S.PrimaryCell><span>{item.pastorName || "Não informado"}</span>{item.pastorSpouseName && <small>{item.pastorSpouseName}</small>}</S.PrimaryCell></td><td>{[item.city, item.state].filter(Boolean).join(" / ") || "Não informada"}</td>{item.memberCount !== undefined && <td><strong>{item.memberCount}</strong></td>}<td><Status value={item.status} /></td><td data-row-actions><Actions item={item} kind="congregation" canManage={canManage} busy={busyId === item.id} protectedItem={item.isHeadquarters} onDetails={() => onDetails(item)} onEdit={() => onEdit(item)} onStatus={() => onStatus(item)} onDelete={() => onDelete({ kind: "congregation", id: item.id, name: item.name, details: "O arquivamento é bloqueado quando existem membros, usuários, documentos ou outros vínculos dependentes." })} onDocuments={canViewDocuments ? () => onDocuments(item) : undefined} /></td></tr>)}</tbody></S.Table></S.TableWrap><MobileRows items={items} canManage={canManage} canViewDocuments={canViewDocuments} busyId={busyId} kind="congregation" onEdit={onEdit} onStatus={onStatus} onDelete={onDelete} onDocuments={onDocuments} onDetails={onDetails} /></>;
}

function PositionTable({ items, canManage, busyId, onEdit, onStatus, onDelete, onDetails }: CommonTableProps<PositionItem> & { onDetails: (item: PositionItem) => void }) {
  return <><S.TableWrap><S.Table><thead><tr><th>Cargo</th><th>Forma feminina</th><th>Siglas</th><th>Ordem</th><th>Status</th><th>Atualização</th><th>Ações</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} onClick={openRowDetails}><td><S.PrimaryCell><strong><ShieldCheck size={14} />{item.name}</strong><small>{item.description || "Sem descrição"}</small></S.PrimaryCell></td><td>{item.femaleName || "—"}</td><td>{[item.abbreviation, item.femaleAbbreviation].filter(Boolean).join(" / ") || "—"}</td><td>{item.displayOrder}</td><td><Status value={item.status} /></td><td>{formatDate(item.updatedAt)}</td><td data-row-actions><Actions item={item} kind="position" canManage={canManage} busy={busyId === item.id} onDetails={() => onDetails(item)} onEdit={() => onEdit(item)} onStatus={() => onStatus(item)} onDelete={() => onDelete({ kind: "position", id: item.id, name: item.name, details: "O cargo só pode ser arquivado quando não estiver atribuído a nenhum membro." })} /></td></tr>)}</tbody></S.Table></S.TableWrap><MobileRows items={items} canManage={canManage} busyId={busyId} kind="position" onEdit={onEdit} onStatus={onStatus} onDelete={onDelete} onDetails={onDetails} /></>;
}

function MobileRows<T extends RegionItem | CongregationListItem | PositionItem>({ items, canManage, canViewDocuments = false, busyId, kind, onEdit, onStatus, onDelete, onDocuments, onDetails }: CommonTableProps<T> & { kind: DeleteTarget["kind"]; canViewDocuments?: boolean; onDocuments?: (item: CongregationListItem) => void }) {
  return <S.MobileList>{items.map((item) => {
    const isRegion = kind === "region";
    const isCongregation = kind === "congregation";
    const regionItem = item as RegionItem;
    const congregation = item as CongregationListItem;
    const position = item as PositionItem;
    const protectedItem = isCongregation && congregation.isHeadquarters;
    const showActions = Boolean(onDetails) || canManage || isRegion || isCongregation;
    return <S.MobileCard key={item.id} onClick={openRowDetails}><S.MobileCardTop><S.PrimaryCell><strong>{isRegion ? <Network size={14} /> : isCongregation ? <Church size={14} /> : <BadgeCheck size={14} />}{item.name}{protectedItem && <S.HeadquartersBadge>Sede</S.HeadquartersBadge>}</strong><small>{isRegion ? regionItem.description || "Sem descrição" : isCongregation ? congregation.regionName || "Sem regional" : position.description || "Sem descrição"}</small></S.PrimaryCell><Status value={item.status} /></S.MobileCardTop><S.MobileMeta><div><dt>{isRegion ? "Coordenação" : isCongregation ? "Dirigente" : "Forma feminina"}</dt><dd>{isRegion ? regionItem.coordinatorName || "Não informada" : isCongregation ? <>{congregation.pastorName || "Não informado"}{congregation.pastorSpouseName && <><br /><small>{congregation.pastorSpouseName}</small></>}</> : position.femaleName || "—"}</dd></div><div><dt>{isRegion ? "Congregações" : isCongregation ? "Localidade" : "Ordem"}</dt><dd>{isRegion ? regionItem.congregationCount : isCongregation ? [congregation.city, congregation.state].filter(Boolean).join(" / ") || "Não informada" : position.displayOrder}</dd></div>{"memberCount" in item && item.memberCount !== undefined && <div><dt>Membros</dt><dd>{item.memberCount}</dd></div>}</S.MobileMeta>{showActions && <S.MobileActions data-row-actions><Actions item={item} kind={kind} canManage={canManage} busy={busyId === item.id} protectedItem={protectedItem} onDetails={onDetails ? () => onDetails(item) : undefined} onEdit={() => onEdit(item)} onStatus={() => onStatus(item)} onDelete={() => onDelete({ kind, id: item.id, name: item.name, details: isRegion ? "A regional só pode ser arquivada sem congregações vinculadas." : isCongregation ? "A Sede e congregações com dependências não podem ser arquivadas." : "Cargos atribuídos a membros não podem ser arquivados." } as DeleteTarget)} onDocuments={isCongregation && canViewDocuments && onDocuments ? () => onDocuments(congregation) : undefined} /></S.MobileActions>}</S.MobileCard>;
  })}</S.MobileList>;
}
