"use client";

import { useRef, useState } from "react";
import {
  Armchair, AudioLines, Boxes, Camera, CarFront, ChevronLeft, ChevronRight, CircleDollarSign,
  Eye, FileChartColumn, House, LandPlot, Monitor, Package, Pencil, Plus, RotateCcw, Search, Wrench, X, type LucideIcon,
} from "lucide-react";
import { AdministrativeReady } from "@/components/navigation/administrative-ready";
import { Button } from "@/components/ui/button";
import { openRowDetails } from "@/components/ui/open-row-details";
import { Toast, ToastViewport } from "@/components/ui/toast";
import { ResultsSkeleton } from "@/components/ui/results-skeleton";
import * as S from "@/modules/organization/components/organization.styles";
import { getAssetAction, listAssetsAction } from "../actions/asset-page.actions";
import { AssetDialog, AssetReportDialog, prepareDetails, prepareForm, prepareReport, type AssetTarget } from "./asset-dialog";
import { normalizeSearchText } from "@/utils/normalize-search-text";
import {
  ASSET_CATEGORIES, ASSET_PAGE_SIZE, ASSET_SEARCH_LIMIT, INITIAL_ASSET_FILTERS, type AssetCategory,
} from "../constants/assets";
import { formatAssetAmount, formatAssetNumber } from "../utils/asset-format";
import type { AssetScope } from "../validations/asset.schemas";
import type { AssetFilters, AssetListItem, AssetPage, AssetPageResult, AssetTotals } from "../validations/asset-page.schemas";
import * as A from "./asset-list.styles";

const icons: Record<AssetCategory, LucideIcon> = {
  REAL_ESTATE: House, VEHICLE: CarFront, LAND: LandPlot, SOUND: AudioLines, MEDIA: Camera,
  ELECTRONICS: Monitor, TOOLS: Wrench, FURNITURE: Armchair, OTHER: Package,
};

const count = new Intl.NumberFormat("pt-BR");

function AssetSummary({ data }: { data?: AssetTotals }) {
  return (
    <A.Summary aria-label="Resumo do patrimônio" aria-live="polite" aria-atomic="true">
      <S.Stat>
        <span><Package size={19} aria-hidden /></span>
        <div><strong>{data ? count.format(data.total) : "—"}</strong><small>Cadastros</small></div>
      </S.Stat>
      <S.Stat $tone="neutral">
        <span><Boxes size={19} aria-hidden /></span>
        <div><strong>{data ? count.format(data.units) : "—"}</strong><small>Unidades</small></div>
      </S.Stat>
      <S.Stat $tone="success">
        <span><CircleDollarSign size={19} aria-hidden /></span>
        <div>
          <strong>{data ? formatAssetAmount(data.amount) : "—"}</strong>
          <small>Valor de referência{data?.hasEstimates && " · Inclui estimativas"}</small>
        </div>
      </S.Stat>
    </A.Summary>
  );
}

function Identity({ item }: { item: AssetListItem }) {
  const Icon = icons[item.category];
  return <A.Identity>
    <strong><Icon size={15} aria-hidden />{item.name}</strong>
    <small>{formatAssetNumber(item.assetNumber)}</small>
  </A.Identity>;
}

function Amount({ item }: { item: AssetListItem }) {
  return <>
    <strong>{formatAssetAmount(item.amount)}</strong>
    {item.isEstimated && <A.Estimate>Estimado</A.Estimate>}
  </>;
}

type OpenAsset = (item: AssetListItem, mode: "view" | "edit") => void;

function RowActions({ item, open, canManage }: { item: AssetListItem; open: OpenAsset; canManage: boolean }) {
  return <S.RowActions>
    <S.IconButton type="button" data-row-details title="Ver detalhes" aria-label={`Ver detalhes de ${item.name}`}
      onPointerEnter={prepareDetails} onFocus={prepareDetails} onClick={() => open(item, "view")}><Eye /></S.IconButton>
    {canManage && <S.IconButton type="button" title="Editar" aria-label={`Editar ${item.name}`}
      onPointerEnter={prepareForm} onFocus={prepareForm} onClick={() => open(item, "edit")}><Pencil /></S.IconButton>}
  </S.RowActions>;
}

function AssetRows({ data, onPage, open, canManage }: {
  data: AssetPage; onPage: (page: number) => void; open: OpenAsset; canManage: boolean;
}) {
  const pages = Math.ceil(data.total / ASSET_PAGE_SIZE);
  return <>
    <S.TableWrap>
      <A.AssetTable aria-label="Bens da Catedral">
        <thead><tr>
          <th scope="col">Bem</th><th scope="col">Categoria</th><th scope="col">Local</th>
          <th scope="col">Qtd.</th><th scope="col">Valor total</th><th scope="col">Ações</th>
        </tr></thead>
        <tbody>{data.items.map(item => (
          <tr key={item.id} onClick={openRowDetails}>
            <td><Identity item={item} /></td>
            <td>{ASSET_CATEGORIES[item.category]}</td>
            <td>{item.location || "Não informado"}</td>
            <td>{count.format(item.quantity)}</td>
            <td><Amount item={item} /></td>
            <td data-row-actions><RowActions item={item} open={open} canManage={canManage} /></td>
          </tr>
        ))}</tbody>
      </A.AssetTable>
    </S.TableWrap>
    <S.MobileList>
      {data.items.map(item => (
        <S.MobileCard key={item.id} onClick={openRowDetails}>
          <S.MobileCardTop><Identity item={item} /><S.HeadquartersBadge>{ASSET_CATEGORIES[item.category]}</S.HeadquartersBadge></S.MobileCardTop>
          <A.Details>
            <div><dt>Local</dt><dd>{item.location || "Não informado"}</dd></div>
            <div><dt>Quantidade</dt><dd>{count.format(item.quantity)}</dd></div>
            <div><dt>Valor total</dt><dd><Amount item={item} /></dd></div>
          </A.Details>
          <S.MobileActions data-row-actions><RowActions item={item} open={open} canManage={canManage} /></S.MobileActions>
        </S.MobileCard>
      ))}
    </S.MobileList>
    <S.Pagination>
      <span>{count.format(data.total)} {data.total === 1 ? "registro" : "registros"} · Página {data.page} de {pages}</span>
      <div>
        <button type="button" aria-label="Página anterior" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}><ChevronLeft /></button>
        <button type="button" aria-label="Próxima página" disabled={data.page >= pages} onClick={() => onPage(data.page + 1)}><ChevronRight /></button>
      </div>
    </S.Pagination>
  </>;
}

type ListState = { result: AssetPageResult; summary?: AssetTotals & { scope: AssetScope } };

function listState(result: AssetPageResult, filters: AssetFilters, previous?: ListState): ListState {
  if (result.status !== "success") {
    return { result, summary: result.status === "error" ? previous?.summary : undefined };
  }
  const { scope } = result;
  const totals = result.summary ?? (!filters.search && !filters.category ? result.data : null);
  if (totals) {
    const { total, units, amount, hasEstimates } = totals;
    return { result, summary: { scope, total, units, amount, hasEstimates } };
  }
  const summary = previous?.summary;
  const sameScope = summary?.scope.accessId === scope.accessId && summary.scope.headquartersId === scope.headquartersId;
  return { result, summary: sameScope ? summary : undefined };
}

export function AssetList({ initial }: { initial: AssetPageResult }) {
  const searchInput = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<AssetTarget | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [toast, setToast] = useState<{ title: string; description?: string } | null>(null);
  const sequence = useRef(0);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<AssetFilters>(INITIAL_ASSET_FILTERS);
  const [state, setState] = useState(() => listState(initial, INITIAL_ASSET_FILTERS));
  const [pending, setPending] = useState(false);
  const filtered = Boolean(filters.search || filters.category);
  const result = pending ? null : state.result;
  const loaded = result?.status === "success" ? result : null;
  const showReport = state.result.status === "success" && state.result.canExport;
  const showCreate = state.result.status === "success" && state.result.canManage;

  async function query(next: AssetFilters) {
    const id = ++sequence.current;
    setFilters(next);
    setPending(true);
    const response = await listAssetsAction(next, !state.summary).catch(() => ({ status: "error" as const }));
    if (id !== sequence.current) return;
    setState(previous => listState(response, next, previous));
    setPending(false);
  }

  function clearSearch() {
    setSearch("");
    if (filters.search) void query({ ...filters, search: "", page: 1 });
  }

  function submitSearch() {
    const name = search.trim();
    if (!name || (pending && name === filters.search && filters.page === 1)) return;
    void query({ ...filters, search: name, page: 1 });
  }

  function open(item: AssetListItem, mode: "edit" | "view") {
    if (!loaded) return;
    setToast(null);
    if (mode === "view") prepareDetails();
    else prepareForm();
    const response = getAssetAction({ id: item.id, scope: loaded.scope }).catch(() => ({
      status: "error" as const, message: "Não foi possível consultar este bem.",
    }));
    setTarget({ mode, item, response });
  }

  return <S.Module>
    <AdministrativeReady screen="assets" />
    <AssetSummary data={state.summary} />
    <S.Panel>
      <S.PanelHeader>
        <div>
          <h2>Bens da Catedral</h2>
          <p>Os indicadores mostram os totais da Catedral.</p>
        </div>
        {(showReport || showCreate) && <A.HeaderActions>
          {showReport && <S.ReportButton variant="outline" title="Relatório" disabled={!loaded}
            onPointerEnter={prepareReport} onFocus={prepareReport}
            onClick={() => { setToast(null); setReportOpen(true); }}>
            <FileChartColumn size={17} aria-hidden />Relatório
          </S.ReportButton>}
          {showCreate && <Button disabled={!loaded} onPointerEnter={prepareForm} onFocus={prepareForm}
            onClick={() => { setToast(null); setTarget({ mode: "create" }); }}><Plus size={16} /> Novo cadastro</Button>}
        </A.HeaderActions>}
      </S.PanelHeader>
      <S.Toolbar $filterCount={1} $memberOrder={false}>
        <A.SearchField as="div" role="search">
          <S.Control ref={searchInput} type="search" aria-label="Buscar por nome" placeholder="Buscar por nome" maxLength={ASSET_SEARCH_LIMIT}
            enterKeyHint="search" value={search} onChange={event => {
              const value = event.target.value;
              if (!value.trim() && filters.search) clearSearch();
              else setSearch(value);
            }}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") submitSearch();
              if (event.key === "Escape") { event.preventDefault(); clearSearch(); }
            }} />
          <A.SearchButton type="button" aria-label="Pesquisar por nome" title="Pesquisar por nome" disabled={!search.trim()}
            onClick={() => { submitSearch(); searchInput.current?.focus(); }}>
            <Search aria-hidden />
          </A.SearchButton>
          {(search || filters.search) && <A.SearchButton $clear type="button" aria-label="Limpar pesquisa" title="Limpar pesquisa"
            onClick={() => { clearSearch(); searchInput.current?.focus(); }}>
            <X aria-hidden />
          </A.SearchButton>}
        </A.SearchField>
        <S.SelectControl aria-label="Filtrar por categoria" value={filters.category}
          onChange={event => query({ ...filters, category: event.target.value as AssetFilters["category"], page: 1 })}>
          <option value="">Todas as categorias</option>
          {Object.entries(ASSET_CATEGORIES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </S.SelectControl>
        <S.ResetFiltersButton type="button" title="Limpar filtros" aria-label="Limpar filtros"
          disabled={!filtered && !search} onClick={() => {
            setSearch("");
            if (filtered) void query(INITIAL_ASSET_FILTERS);
          }}>
          <RotateCcw aria-hidden />
        </S.ResetFiltersButton>
      </S.Toolbar>
      {!result ? <ResultsSkeleton label="Atualizando patrimônio" columns={6} /> : !loaded ? (
        <S.Empty role="alert">
          <p>{result.status === "configuration"
            ? "Confira se a Catedral está cadastrada como Sede ativa da igreja."
            : "Não foi possível carregar o patrimônio."}</p>
          <Button variant="outline" onClick={() => query(filters)}>Tentar novamente</Button>
        </S.Empty>
      ) : loaded.data.items.length === 0 ? (
        <S.Empty role="status">
          <span><Package aria-hidden /></span>
          <h3>{filtered ? "Nenhum resultado encontrado" : "Nenhum bem cadastrado"}</h3>
          <p>{filtered ? "Ajuste o nome ou a categoria para buscar novamente." : "Os bens cadastrados na Catedral aparecerão aqui."}</p>
        </S.Empty>
      ) : <AssetRows data={loaded.data} canManage={loaded.canManage} open={open} onPage={page => query({ ...filters, page })} />}
    </S.Panel>
    {loaded?.canExport && reportOpen && <AssetReportDialog scope={loaded.scope} initialCategory={filters.category}
      onClose={() => setReportOpen(false)} />}
    {loaded && target && <AssetDialog target={target} scope={loaded.scope} canExport={loaded.canExport} canManage={loaded.canManage}
      filters={{ ...filters, page: loaded.data.page }} onClose={() => setTarget(null)}
      onEdit={() => { if (target.mode === "view") setTarget({ ...target, mode: "edit" }); }}
      onRetry={() => { if (target.mode !== "create") open(target.item, target.mode); }}
      onSaved={(savedPage, values) => {
        const outside = (filters.category && values.category !== filters.category)
          || !normalizeSearchText(values.name).includes(normalizeSearchText(filters.search));
        setTarget(null);
        // The modal's original button can disappear when a row no longer matches the filters.
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) searchInput.current?.focus({ preventScroll: true });
        });
        setToast({
          title: target.mode === "create" ? "Bem cadastrado" : "Bem atualizado",
          description: outside ? "O bem salvo está fora dos filtros atuais." : undefined,
        });
        const next = { ...filters, page: savedPage.status === "success" ? savedPage.data.page : loaded.data.page };
        setFilters(next);
        setState(listState(savedPage, next));
      }} />}
    {toast && <ToastViewport><Toast {...toast} onClose={() => setToast(null)} /></ToastViewport>}
  </S.Module>;
}
