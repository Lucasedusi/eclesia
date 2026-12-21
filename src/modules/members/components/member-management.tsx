"use client";

import { AdministrativeReady } from "@/components/navigation/administrative-ready";

import { useMobileTransition } from "@/components/navigation/mobile-transition";
import { openRowDetails } from "@/components/ui/open-row-details";
import { MemberResultsSkeleton } from "@/components/ui/administrative-skeleton";

import { DateField } from "@/components/form/pickers/date-field";
import {
  FormEvent,
  type ComponentProps,
  startTransition,
  Suspense,
  use,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  X,
  ArrowLeft,
  ArrowRight,
  Building2,
  Church,
  Eye,
  FileSpreadsheet,
  FileChartColumn,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
  UserRoundX,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Modal } from "@/components/ui/modal";
import { LinkPendingIndicator } from "@/components/navigation/navigation-feedback";
import { Toast, ToastViewport } from "@/components/ui/toast";
import {
  changeMemberLifecycleAction,
  listMembersAction,
} from "../actions/member.actions";
import {
  memberStatusOptions,
  memberTypeOptions,
} from "../constants/member-form-options";
import type {
  MemberCapabilities,
  MemberFilters,
  MemberLifecycleInput,
  MemberListItem,
  MemberListParams,
  MemberListData,
  MemberStats,
} from "../types/member.types";
import {
  memberStatusLabels,
} from "../utils/member-formatters";
import { MemberIdentity, MemberSearchField } from "./member-list-fields";
import { normalizeMemberSearch, sameMemberListFilters, sameMemberListPage } from "../utils/member-list-search";
import { memberListHref, rememberMemberListReturn, takeMemberSaveNotice } from "../utils/member-save-notice";
import { MemberDetailsModal } from "./member-details-dialog";
import { MemberReportDialog } from "./member-report-dialog";
import styles from "./member-mobile.module.css";
import { getMemberFilterChips, MemberFilterSheet } from "./member-mobile-filters";
import * as S from "./members.styles";

type Props = {
  accessId: string;
  scopeKey: string;
  initial: MemberListData;
  params: MemberListParams;
  filters: Promise<MemberFilters | null>;
  capabilities: MemberCapabilities;
};

type Notice = {
  title: string;
  description: string;
  variant: "success" | "danger" | "warning";
};

type FilterSelectProps = ComponentProps<typeof S.Select> & {
  filters: Props["filters"];
  catalog: keyof MemberFilters;
  placeholder: string;
};

function MemberFilterOptions({ filters, catalog, placeholder, ...props }: FilterSelectProps) {
  const options = use(filters);
  return <S.Select {...props} disabled={!options}>
    <option value="">{options ? placeholder : "Opções indisponíveis"}</option>
    {options?.[catalog].map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
  </S.Select>;
}

function MemberFilterSelect(props: FilterSelectProps) {
  return <Suspense fallback={<S.Select aria-label={props["aria-label"]} disabled><option>Carregando opções…</option></S.Select>}>
    <MemberFilterOptions {...props} />
  </Suspense>;
}

export function MemberStatsCards({ stats }: { stats: MemberStats | null }) {
  if (!stats) return <S.Panel className="p-4" role="status">Resumo dos membros indisponível.</S.Panel>;
  return (
    <S.Stats className={styles.stats} aria-label="Resumo dos membros">
      <S.Stat>
        <span>
          <UsersRound size={19} />
        </span>
        <div>
          <strong>{stats.total}</strong>
          <small><span className={styles.desktopOnly}>Total de Cadastros</span><span className={styles.mobileOnly}>Total</span></small>
        </div>
      </S.Stat>
      <S.Stat $tone="success">
        <span>
          <UserCheck size={19} />
        </span>
        <div>
          <strong>{stats.active}</strong>
          <small>Ativos</small>
        </div>
      </S.Stat>
      <S.Stat $tone="warning">
        <span>
          <UserRoundX size={19} />
        </span>
        <div>
          <strong>{stats.inactive}</strong>
          <small>Inativos</small>
        </div>
      </S.Stat>
      <S.Stat $tone="danger">
        <span>
          <Archive size={19} />
        </span>
        <div>
          <strong>{stats.archived}</strong>
          <small>Arquivados</small>
        </div>
      </S.Stat>
    </S.Stats>
  );
}

export function MemberManagement({
  accessId,
  scopeKey,
  initial,
  params: initialParams,
  filters,
  capabilities,
}: Props) {
  const mobile = useMobileTransition();
  const [params, setParams] = useState(initialParams);
  const [result, setResult] = useState({ source: initial.rows, list: initial, pending: false });
  // Activity retains the previous search. Adopt the new server page before
  // paint and discard the old rows so opening and cancelling cannot revive them.
  if (result.source !== initial.rows && sameMemberListPage(params, initialParams)) {
    setResult({ source: initial.rows, list: initial, pending: false });
  }
  const { list, pending } = result;
  const [searchInput, setSearchInput] = useState(initialParams.search);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(
    Boolean(
      initialParams.roleId ||
      initialParams.memberType ||
      initialParams.archived ||
      initialParams.sort !== "name_asc",
    ),
  );
  const [selection, setSelection] = useState<MemberListItem | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [menuMember, setMenuMember] = useState<MemberListItem | null>(null);
  const [lifecycle, setLifecycle] = useState<MemberLifecycleInput | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [skeletonRows, setSkeletonRows] = useState(5);
  const unavailableTotal = useRef<MemberListData["total"] | null>(null);
  useEffect(() => {
    const total = list.total;
    void total.then(value => { if (value === null) unavailableTotal.current = total; });
  }, [list.total]);
  const lifecycleFormId = useId();

  const returnScroll = useRef(0);
  useEffect(() => {
    const saved = takeMemberSaveNotice(accessId);
    if (saved) {
      returnScroll.current = saved.scrollY;
      startTransition(() => setNotice(saved.notice));
    }
    // The detail dialog restores its own scroll lock when it closes.
    if (selection || !returnScroll.current) return;
    let active = true;
    void initial.rows.then(() => {
      if (!active) return;
      window.scrollTo({ top: returnScroll.current, behavior: "instant" });
      returnScroll.current = 0;
    });
    return () => { active = false; };
  }, [accessId, initial.rows, selection]);

  function rememberReturn(memberId?: string) {
    rememberMemberListReturn(accessId, memberId, params, window.scrollY);
  }

  function rememberResultsHeight() {
    const results = resultsRef.current;
    if (!results || results.querySelector("[data-member-results]")) return;
    setSkeletonRows(Math.max(1, results.querySelectorAll("tbody tr").length));
    results.style.setProperty("--members-results-height", `${results.offsetHeight}px`);
  }

  function load(next: MemberListParams, forceRecount = false) {
    rememberResultsHeight();
    setParams(next);
    window.history.replaceState(null, "", memberListHref(next));
    const recount = forceRecount || unavailableTotal.current === list.total || !sameMemberListFilters(params, next);
    const response = listMembersAction(next, { accessId, scopeKey, recount });
    const rows = response.then((result) => result.rows).catch(() => null);
    const total = recount ? response.then((result) => result.total).catch(() => null) : list.total;
    setResult({ source: initial.rows, list: { rows, total }, pending: true });
    void rows.then(() => {
      setResult(current => current.list.rows === rows ? { ...current, pending: false } : current);
    });
  }

  function changeFilter(
    field: keyof MemberListParams,
    value: string | boolean | number,
  ) {
    load({ ...params, [field]: value, page: 1 });
  }

  function changePage(page: number) {
    load({ ...params, page });
    const results = resultsRef.current;
    results?.focus({ preventScroll: true });
    results?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  function submitSearch() {
    const term = normalizeMemberSearch(searchInput);
    if (term && !(pending && params.search === term)) load({ ...params, search: term, page: 1 });
  }

  function clearSearch() {
    setSearchInput("");
    if (params.search) load({ ...params, search: "", page: 1 });
  }

  function refresh() {
    load(params, true);
  }

  function beginLifecycle(
    member: MemberListItem,
    action: MemberLifecycleInput["action"],
  ) {
    setMenuMember(null);
    setLifecycle({
      memberId: member.id,
      action,
      eventDate: new Date().toISOString().slice(0, 10),
      expectedEndDate: "",
      reason: "",
      endRoles: true,
      reactivateRole: true,
    });
  }

  async function submitLifecycle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lifecycle) return;

    const submittedAction = lifecycle.action;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const input: MemberLifecycleInput = {
      ...lifecycle,
      eventDate: String(form.get("eventDate") ?? lifecycle.eventDate),
      expectedEndDate: String(form.get("expectedEndDate") ?? ""),
      reason: String(form.get("reason") ?? ""),
      targetCongregationId: String(form.get("targetCongregationId") ?? ""),
      destinationChurch: String(form.get("destinationChurch") ?? ""),
      endRoles: form.get("endRoles") === "on",
      reactivateRole: form.get("reactivateRole") === "on",
    };

    try {
      const response = await changeMemberLifecycleAction(input);
      setNotice({
        title: response.success
          ? submittedAction === "END_DISCIPLINE"
            ? "Disciplina encerrada"
            : "Movimentação concluída"
          : "Não foi possível concluir",
        description: response.message,
        variant: response.success ? "success" : "danger",
      });

      if (response.success) {
        setLifecycle(null);
        refresh();
      }
    } catch {
      console.error("Erro ao movimentar membro:");
      setNotice({
        title: "Não foi possível concluir",
        description: "Ocorreu um erro inesperado. Tente novamente.",
        variant: "danger",
      });
    } finally {
      setBusy(false);
    }
  }

  const requiresReason = Boolean(
    lifecycle &&
    ["MOVE_CONGREGATION", "INACTIVATE", "DISCIPLINE"].includes(
      lifecycle.action,
    ),
  );
  const title = lifecycle
    ? {
        MOVE_CONGREGATION: "Mudar Congregação",
        INACTIVATE: "Inativar membro",
        REACTIVATE: "Reativar membro",
        TRANSFER: "Transferir para outra igreja",
        DISCIPLINE: "Registrar disciplina",
        END_DISCIPLINE: "Encerrar disciplina",
        DECEASED: "Registrar falecimento",
        ARCHIVE: "Arquivar cadastro",
        RESTORE: "Restaurar cadastro",
      }[lifecycle.action]
    : "Movimentação";
  const lifecycleInfo = lifecycle
    ? {
        MOVE_CONGREGATION:
          "O membro será vinculado à nova Congregação e a alteração ficará registrada no histórico.",
        INACTIVATE:
          "O cadastro permanecerá disponível para consulta, mas o membro ficará com situação inativa.",
        REACTIVATE:
          "O membro voltará à situação ativa sem perder as movimentações anteriores.",
        TRANSFER:
          "A transferência encerrará o vínculo ativo com esta igreja e poderá encerrar o Cargo atual.",
        DISCIPLINE:
          "O evento será tratado como informação sensível e poderá suspender o Cargo atual.",
        END_DISCIPLINE:
          "O membro voltará à situação ativa. O Cargo suspenso poderá ser reativado quando não houver outro Cargo ativo.",
        DECEASED:
          "O cadastro será preservado, o Cargo atual será encerrado e a data ficará no histórico.",
        ARCHIVE:
          "O cadastro sairá das listagens atuais, mas continuará preservado para auditoria.",
        RESTORE:
          "O cadastro arquivado voltará a aparecer nas listagens atuais.",
      }[lifecycle.action]
    : "";

  const filterChips = getMemberFilterChips(params, filters);
  const hasActiveFilters = Boolean(
    searchInput.trim() ||
    params.regionId ||
    params.congregationId ||
    params.roleId ||
    params.status ||
    params.memberType ||
    params.importBatchId ||
    params.archived ||
    params.sort !== "name_asc",
  );

  function resetFilters() {
    setSearchInput("");
    setAdvancedFiltersOpen(false);

    load({
      ...params,
      page: 1,
      search: "",
      regionId: "",
      congregationId: "",
      roleId: "",
      status: "ACTIVE",
      memberType: "",
      importBatchId: "",
      archived: false,
      sort: "name_asc",
    });
  }

  return (
    <>
      <S.Module>
        <S.Panel className={styles.panel}>
          <S.PanelHeader className={styles.desktopOnly}>
            <div>
              <h2>Relação de membros</h2>
              <p>
                Listagem de Membros
              </p>
            </div>
            <S.HeaderActions>
              {capabilities.exportSheet && (
                <S.HeaderActionButton type="button" title="Relatório" onClick={() => setReportOpen(true)}>
                  <FileChartColumn aria-hidden="true" />
                  <span>Relatório</span>
                </S.HeaderActionButton>
              )}
              {capabilities.import && (
                <S.HeaderActionLink
                  href="/membros/importar"
                  title="Cadastro em Lote"
                >
                  <FileSpreadsheet aria-hidden="true" />
                  <span>Cadastro em Lote</span>
                  <LinkPendingIndicator />
                </S.HeaderActionLink>
              )}
              {capabilities.create && (
                <S.HeaderActionLink href="/membros/novo" onNavigate={() => rememberReturn()} $primary>
                  <Plus aria-hidden="true" />
                  <span>Novo membro</span>
                  <LinkPendingIndicator />
                </S.HeaderActionLink>
              )}
            </S.HeaderActions>
          </S.PanelHeader>

          <S.Toolbar className={styles.toolbar}>
            <MemberSearchField label="Pesquisar membros" placeholder={capabilities.viewSensitiveIdentity ? "Nome, código ou CPF" : "Nome ou código"}
              value={searchInput} maxLength={80} pending={pending} onChange={event => {
                const value = event.target.value;
                if (!value.trim() && params.search) clearSearch();
                else setSearchInput(value);
              }}
              appliedSearch={params.search} onSubmit={submitSearch} onClear={clearSearch} />
            <button type="button" className={styles.filterTrigger} data-active={filterChips.length > 0} aria-expanded={filterSheetOpen} aria-haspopup="dialog" aria-label="Abrir filtros de membros" onClick={() => setFilterSheetOpen(true)}>
              <SlidersHorizontal aria-hidden size={20} />
            </button>
            <div className={styles.desktopControls}>
            <S.Select
              aria-label="Situação dos membros"
              value={params.status}
              onChange={(event) => changeFilter("status", event.target.value)}
            >
              <option value="">Todas as Situações</option>
              {memberStatusOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </S.Select>
            <MemberFilterSelect filters={filters} catalog="regions" placeholder="Todas as Regionais"
              aria-label="Regional" value={params.regionId} onChange={(event) => changeFilter("regionId", event.target.value)} />
            <MemberFilterSelect filters={filters} catalog="congregations" placeholder="Todas as Congregações"
              aria-label="Congregação" value={params.congregationId} onChange={(event) => changeFilter("congregationId", event.target.value)} />
            <S.AdvancedFiltersButton
              type="button"
              $open={advancedFiltersOpen}
              aria-expanded={advancedFiltersOpen}
              aria-controls="member-advanced-filters"
              onClick={() => setAdvancedFiltersOpen((open) => !open)}
            >
              <SlidersHorizontal aria-hidden="true" />
              Filtros avançados
            </S.AdvancedFiltersButton>

            <S.ResetFiltersButton
              type="button"
              title="Limpar filtros"
              aria-label="Limpar filtros da listagem de membros"
              disabled={!hasActiveFilters}
              onClick={resetFilters}
            >
              <RotateCcw aria-hidden="true" />
            </S.ResetFiltersButton>

            {advancedFiltersOpen && (
              <S.AdvancedFilters id="member-advanced-filters">
                <MemberFilterSelect filters={filters} catalog="roles" placeholder="Todos os Cargos"
                  aria-label="Cargo" value={params.roleId} onChange={(event) => changeFilter("roleId", event.target.value)} />
                <S.Select
                  value={params.memberType}
                  onChange={(event) =>
                    changeFilter("memberType", event.target.value)
                  }
                >
                  <option value="">Todos os tipos</option>
                  {memberTypeOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </S.Select>
                <S.Select
                  value={params.archived ? "archived" : "current"}
                  onChange={(event) =>
                    load({ ...params, page: 1, archived: event.target.value === "archived", status: event.target.value === "archived" ? "" : "ACTIVE" })
                  }
                >
                  <option value="current">Cadastros atuais</option>
                  <option value="archived">Arquivados</option>
                </S.Select>
                <S.Select
                  value={params.sort}
                  onChange={(event) => changeFilter("sort", event.target.value)}
                >
                  <option value="name_asc">Nome A–Z</option>
                  <option value="name_desc">Nome Z–A</option>
                  <option value="recent">Mais recentes</option>
                  <option value="oldest">Mais antigos</option>
                  <option value="code">Código</option>
                </S.Select>
              </S.AdvancedFilters>
            )}
            </div>
          </S.Toolbar>
          {filterChips.length > 0 && <div className={styles.chips} aria-label="Filtros aplicados">
            {filterChips.map(chip => <button key={chip.key} type="button" onClick={() => load({ ...params, ...chip.remove, page: 1 })}>
              <span className="sr-only">Remover filtro </span>{chip.label}<X aria-hidden size={14} />
            </button>)}
          </div>}
          <h2 className="sr-only">Lista de membros</h2>

          <div ref={resultsRef} className={styles.results} role="region" aria-label="Lista de membros" tabIndex={-1}>
            <Suspense fallback={<MemberResultsSkeleton rows={skeletonRows} canEdit={capabilities.update && !params.archived} />}>
              <MemberRows rows={list.rows} capabilities={capabilities}
                onDetails={setSelection} onMenu={setMenuMember} onEdit={rememberReturn} />
            </Suspense>

            <S.Pagination className={styles.pagination}>
              <span className={styles.mobileOnly}>
                <Suspense fallback="Contando…"><MemberTotal total={list.total} pageSize={params.pageSize} format="records" /></Suspense>
              </span>
              <span className={styles.desktopOnly}>
                Página {params.page}
                <Suspense fallback=" · Calculando total…"><MemberTotal total={list.total} pageSize={params.pageSize} /></Suspense>
              </span>
              <div>
                <S.Select
                  fieldClassName={styles.desktopOnly}
                  value={params.pageSize}
                  onChange={(event) =>
                    changeFilter("pageSize", Number(event.target.value))
                  }
                >
                  <option value={20}>20 por página</option>
                  <option value={50}>50 por página</option>
                  <option value={100}>100 por página</option>
                </S.Select>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="Anterior"
                  disabled={params.page <= 1 || pending}
                  onClick={() => changePage(params.page - 1)}
                >
                  <ArrowLeft size={16} aria-hidden /><span className={styles.desktopOnly}>Anterior</span>
                </Button>
                <span className={styles.mobileOnly}>
                  <span className="sr-only">Página </span>{params.page}<Suspense fallback=""><MemberTotal total={list.total} pageSize={params.pageSize} format="pages" /></Suspense>
                </span>
                <Suspense fallback={<Button size="sm" variant="secondary" aria-label="Próxima" disabled><span className={styles.desktopOnly}>Próxima</span><ArrowRight size={16} aria-hidden /></Button>}>
                  <NextPage rows={list.rows} disabled={pending} onNext={() => changePage(params.page + 1)} />
                </Suspense>
              </div>
            </S.Pagination>
          </div>
        </S.Panel>
      </S.Module>

      {capabilities.create && <Link href="/membros/novo" className={styles.createButton} aria-label="Novo membro"
        onNavigate={event => {
          rememberReturn();
          if (!mobile) return;
          event.preventDefault();
          mobile.navigate("/membros/novo");
        }}>
        <Plus size={24} aria-hidden />
      </Link>}
      {filterSheetOpen && <MemberFilterSheet params={params} filters={filters} onClose={() => setFilterSheetOpen(false)}
        onApply={changes => load({ ...params, ...changes, page: 1 })} />}
      {reportOpen && <MemberReportDialog params={params} filters={filters} capabilities={capabilities} onClose={() => setReportOpen(false)} />}

      {selection && (
        <MemberDetailsModal
          key={selection.id}
          member={selection}
          filters={filters}
          capabilities={capabilities}
          onClose={() => setSelection(null)}
          onEdit={rememberReturn}
          onChanged={() => void refresh()}
        />
      )}

      {menuMember && (
        <Modal
          open
          title={`Ações de ${menuMember.fullName}`}
          description="Movimentações preservam o histórico do membro."
          icon={<MoreHorizontal />}
          onClose={() => setMenuMember(null)}
        >
          <S.Menu>
            {menuMember.archived ? (
              capabilities.restore && (
                <S.MenuButton
                  onClick={() => beginLifecycle(menuMember, "RESTORE")}
                >
                  <ArchiveRestore /> Restaurar cadastro
                </S.MenuButton>
              )
            ) : (
              <>
                {menuMember.memberStatus === "ACTIVE" &&
                  capabilities.transfer && (
                    <S.MenuButton
                      onClick={() =>
                        beginLifecycle(menuMember, "MOVE_CONGREGATION")
                      }
                    >
                      <Building2 /> Mudar Congregação
                    </S.MenuButton>
                  )}
                {menuMember.memberStatus === "ACTIVE" &&
                  capabilities.changeStatus && (
                    <S.MenuButton
                      onClick={() => beginLifecycle(menuMember, "INACTIVATE")}
                    >
                      <UserRoundX /> Inativar
                    </S.MenuButton>
                  )}
                {menuMember.memberStatus === "INACTIVE" &&
                  capabilities.changeStatus && (
                    <S.MenuButton
                      onClick={() => beginLifecycle(menuMember, "REACTIVATE")}
                    >
                      <UserCheck /> Reativar
                    </S.MenuButton>
                  )}
                {menuMember.memberStatus === "ACTIVE" &&
                  capabilities.transfer && (
                    <S.MenuButton
                      onClick={() => beginLifecycle(menuMember, "TRANSFER")}
                    >
                      <Church /> Transferir para outra igreja
                    </S.MenuButton>
                  )}
                {menuMember.memberStatus === "ACTIVE" &&
                  capabilities.changeStatus &&
                  capabilities.viewSensitiveHistory && (
                    <S.MenuButton
                      onClick={() => beginLifecycle(menuMember, "DISCIPLINE")}
                    >
                      <ShieldAlert /> Registrar disciplina
                    </S.MenuButton>
                  )}
                {menuMember.memberStatus === "DISCIPLINED" &&
                  capabilities.changeStatus &&
                  capabilities.viewSensitiveHistory && (
                    <S.MenuButton
                      onClick={() =>
                        beginLifecycle(menuMember, "END_DISCIPLINE")
                      }
                    >
                      <ShieldCheck /> Encerrar disciplina
                    </S.MenuButton>
                  )}
                {menuMember.memberStatus === "ACTIVE" &&
                  capabilities.changeStatus && (
                    <S.MenuButton
                      onClick={() => beginLifecycle(menuMember, "DECEASED")}
                    >
                      <UserRoundX /> Falecimento
                    </S.MenuButton>
                  )}
                {capabilities.archive && (
                  <S.MenuButton
                    onClick={() => beginLifecycle(menuMember, "ARCHIVE")}
                  >
                    <Archive /> Arquivar
                  </S.MenuButton>
                )}
              </>
            )}
          </S.Menu>
        </Modal>
      )}

      {lifecycle && (
        <Modal
          open
          title={title}
          description="A operação será registrada no histórico eclesiástico."
          icon={
            lifecycle.action === "END_DISCIPLINE" ? <ShieldCheck /> : <Church />
          }
          size="lg"
          onClose={() => setLifecycle(null)}
          busy={busy}
          footer={
            <S.ModalFooter>
              <span />
              <div>
                <Button
                  variant="outline"
                  onClick={() => setLifecycle(null)}
                  disabled={busy}
                >
                  Cancelar
                </Button>
                <Button type="submit" form={lifecycleFormId} loading={busy}>
                  {busy
                    ? "Salvando..."
                    : lifecycle.action === "END_DISCIPLINE"
                      ? "Encerrar disciplina"
                      : "Confirmar movimentação"}
                </Button>
              </div>
            </S.ModalFooter>
          }
        >
          <S.ActionForm id={lifecycleFormId} onSubmit={submitLifecycle}>
            <S.FormIntro>{lifecycleInfo}</S.FormIntro>
            <S.FieldGrid>
              <S.Field>
                <span>Data do evento *</span>
                <DateField
                  name="eventDate"
                  label="Data do evento" hideLabel
                  required
                  value={lifecycle.eventDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(value) =>
                    setLifecycle((current) =>
                      current
                        ? { ...current, eventDate: value }
                        : current,
                    )
                  }
                />
              </S.Field>
              {lifecycle.action === "DISCIPLINE" && (
                <S.Field>
                  <span>Previsão de encerramento</span>
                  <DateField
                    name="expectedEndDate"
                    label="Previsão de encerramento" hideLabel
                    min={lifecycle.eventDate}
                    value={lifecycle.expectedEndDate ?? ""}
                    onChange={(value) =>
                      setLifecycle((current) =>
                        current
                          ? { ...current, expectedEndDate: value }
                          : current,
                      )
                    }
                  />
                </S.Field>
              )}
              {lifecycle.action === "MOVE_CONGREGATION" && (
                <S.Field>
                  <span>Nova Congregação *</span>
                  <MemberFilterSelect filters={filters} catalog="congregations" placeholder="Selecione"
                    name="targetCongregationId" aria-label="Nova Congregação" required defaultValue="" />
                </S.Field>
              )}
              {lifecycle.action === "TRANSFER" && (
                <S.Field>
                  <span>Igreja de destino *</span>
                  <S.Control
                    name="destinationChurch"
                    required
                    placeholder="Nome da igreja de destino"
                  />
                </S.Field>
              )}
              {!["ARCHIVE", "RESTORE"].includes(lifecycle.action) && (
                <S.Field $span={2}>
                  <span>
                    {lifecycle.action === "END_DISCIPLINE"
                      ? "Observação"
                      : "Motivo ou observação"}
                    {requiresReason ? " *" : ""}
                  </span>
                  <S.Textarea
                    name="reason"
                    required={requiresReason}
                    placeholder={
                      lifecycle.action === "END_DISCIPLINE"
                        ? "Observação opcional sobre o encerramento"
                        : "Descreva o motivo desta movimentação"
                    }
                  />
                </S.Field>
              )}
              {["TRANSFER", "DISCIPLINE"].includes(lifecycle.action) && (
                <S.CheckField $span={2}>
                  <Checkbox
                    id="endRoles"
                    name="endRoles"
                    defaultChecked
                    label={
                      lifecycle.action === "DISCIPLINE"
                        ? "Suspender Cargo atual"
                        : "Encerrar Cargo atual"
                    }
                  />
                </S.CheckField>
              )}
              {lifecycle.action === "END_DISCIPLINE" && (
                <S.CheckField $span={2}>
                  <Checkbox
                    id="reactivateRole"
                    name="reactivateRole"
                    defaultChecked
                    label="Reativar o Cargo suspenso"
                  />
                </S.CheckField>
              )}
            </S.FieldGrid>
          </S.ActionForm>
        </Modal>
      )}

      {notice && (
        <ToastViewport>
          <Toast
            title={notice.title}
            description={notice.description}
            variant={notice.variant}
            onClose={() => setNotice(null)}
          />
        </ToastViewport>
      )}
    </>
  );
}

function MemberTotal({ total, pageSize, format = "summary" }: { total: MemberListData["total"]; pageSize: number; format?: "records" | "pages" | "summary" }) {
  const count = use(total);
  if (count === null) return format === "pages" ? "" : "Total indisponível";
  const pages = ` de ${Math.max(1, Math.ceil(count / pageSize))}`;
  if (format === "pages") return pages;
  if (format === "records") return `${count} ${count === 1 ? "registro" : "registros"}`;
  return `${pages} · ${count} registro(s)`;
}

function NextPage({ rows, disabled, onNext }: { rows: MemberListData["rows"]; disabled: boolean; onNext: () => void }) {
  const result = use(rows);
  return <Button size="sm" variant="secondary" aria-label="Próxima" disabled={disabled || !result?.hasNextPage} onClick={onNext}>
    <span className={styles.desktopOnly}>Próxima</span><ArrowRight size={16} aria-hidden />
  </Button>;
}

function MemberRows({ rows, capabilities, onDetails, onMenu, onEdit }: {
  rows: MemberListData["rows"]; capabilities: MemberCapabilities;
  onDetails: (member: MemberListItem) => void; onMenu: (member: MemberListItem) => void;
  onEdit: (memberId: string) => void;
}) {
  const result = use(rows);
  if (!result) return <S.Empty role="alert">Não foi possível carregar a listagem de membros.</S.Empty>;
  return result.items.length === 0 ? (
    <S.Empty>
      <AdministrativeReady screen="members" />
      <div>
        <UsersRound size={30} />
        <h3>Nenhum membro encontrado</h3>
        <p>Ajuste os filtros ou cadastre um novo membro.</p>
      </div>
    </S.Empty>
  ) : (
    <>
      <AdministrativeReady screen="members" />
      <S.TableWrap>
        <S.Table>
          <thead>
            <tr>
              <th>Membro</th>
              <th>Congregação</th>
              <th>Cargo</th>
              <th>WhatsApp</th>
              <th>Situação</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((member) => (
              <tr key={member.id} data-open-details onClick={openRowDetails}>
                <td>
                  <MemberIdentity name={member.fullName} code={member.memberCode} />
                </td>
                <td>
                  {member.congregationName}
                  <br />
                  <small>{member.regionName}</small>
                </td>
                <td>{member.role || "—"}</td>
                <td>{member.whatsapp || "Não informado"}</td>
                <td>
                  <S.Status $status={member.memberStatus}>
                    {member.archived
                      ? "Arquivado"
                      : memberStatusLabels[member.memberStatus]}
                  </S.Status>
                </td>
                <td data-row-actions>
                  <S.Actions>
                    <S.IconButton
                      data-row-details title="Ver ficha"
                      onClick={() => onDetails(member)}
                    >
                      <Eye />
                    </S.IconButton>
                    {capabilities.update && !member.archived && (
                      <Link
                        href={`/membros/${member.id}/editar`}
                        onNavigate={() => onEdit(member.id)}
                        aria-label={`Editar ${member.fullName}`}
                      >
                        <S.IconButton as="span" title="Editar">
                          <Pencil />
                          <LinkPendingIndicator />
                        </S.IconButton>
                      </Link>
                    )}
                    <S.IconButton
                      title="Outras ações"
                      onClick={() => onMenu(member)}
                    >
                      <MoreHorizontal />
                    </S.IconButton>
                  </S.Actions>
                </td>
              </tr>
            ))}
          </tbody>
        </S.Table>
      </S.TableWrap>
      <S.MobileList className={styles.cards}>
        {result.items.map(member => (
          <article className={styles.card} key={member.id}>
            <button type="button" className={styles.openCard} aria-label={`Ver ficha de ${member.fullName}`} onClick={() => onDetails(member)}>
              <span className={styles.avatar} aria-hidden>{member.fullName.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase()}</span>
              <span className={styles.identity}><strong>{member.fullName}</strong><span>{member.congregationName}</span></span>
              <S.Status className={styles.badge} $status={member.archived ? "ARCHIVED" : member.memberStatus}>
                {member.archived ? "Arquivado" : memberStatusLabels[member.memberStatus]}
              </S.Status>
            </button>
          </article>
        ))}
      </S.MobileList>
    </>
  );
}
