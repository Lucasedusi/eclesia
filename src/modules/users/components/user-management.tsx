"use client";

import { lazy, Suspense, useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { getInitials } from "@/utils/person-name";
import { ACCESS_ROLES, ROLE_LABELS } from "@/modules/auth/types/auth.types";
import { loadAccessEditor, loadDirectoryPage } from "../actions/user-directory.actions";
import { EMPTY_DIRECTORY_FILTERS, type AccessDetails, type AccessPage, type AccessSummary, type DirectoryFilters } from "../types/user-management.types";
import { useUserWorkspace } from "./user-access-stats";
import * as S from "./user-management.styles";

const AccessEditor = lazy(() => import("./user-access-editor"));
const statusLabels = { ACTIVE: "Ativo", INACTIVE: "Inativo", BLOCKED: "Bloqueado" } as const;

function AccessCard({ access, canExpand, onSaved }: { access: AccessSummary; canExpand: boolean; onSaved: (impact: string | undefined) => void }) {
  const [editor, setEditor] = useState<{ details: Promise<AccessDetails | null>; startedAt: number } | null>(null);
  return <S.AccessCard>
    <S.AccessSummary>
      <S.Person><S.Avatar>{getInitials(access.name)}</S.Avatar><S.PersonMeta><strong>{access.name}</strong><small>{access.email}</small></S.PersonMeta></S.Person>
      <S.Meta><span>Papel</span><strong>{ROLE_LABELS[access.role]}</strong></S.Meta>
      <S.Meta><span>Escopo</span><strong>{access.targetName}</strong></S.Meta>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <S.Badge $status={access.status}>{statusLabels[access.status]}</S.Badge>
        {canExpand && <S.ExpandButton type="button" aria-label="Editar acesso" aria-expanded={Boolean(editor)}
          onClick={() => setEditor(editor ? null : { startedAt: performance.now(), details: loadAccessEditor(access.id).catch(() => null) })}>
          {editor ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
        </S.ExpandButton>}
      </div>
    </S.AccessSummary>
    {editor && <Suspense fallback={<S.Empty role="status">Carregando detalhes do acesso…</S.Empty>}>
      <AccessEditor {...editor} onSaved={impact => { setEditor(null); onSaved(impact); }} />
    </Suspense>}
  </S.AccessCard>;
}

type ListRequest = { filters: DirectoryFilters; offsets: number[] };
export function UserDirectory({ initial, canUpdate, canManage, canFinance }: {
  initial: AccessPage | null; canUpdate: boolean; canManage: boolean; canFinance: boolean;
}) {
  const { revision, accessSaved } = useUserWorkspace();
  const [request, setRequest] = useState<ListRequest>({ filters: EMPTY_DIRECTORY_FILTERS, offsets: [0] });
  const [result, setResult] = useState<{ request: ListRequest; revision: number; page: AccessPage | null } | null>(null);
  const [notice, setNotice] = useState("");
  const { filters, offsets } = request;
  const offset = offsets[offsets.length - 1];
  const useInitial = revision === 0 && offset === 0 && filters === EMPTY_DIRECTORY_FILTERS && initial !== null;

  useEffect(() => {
    if (useInitial) return;
    let current = true;
    const timer = setTimeout(async () => {
      const page = await loadDirectoryPage(filters, offset).catch(() => null);
      if (current) setResult({ request, revision, page });
    }, filters.query ? 220 : 0);
    return () => { current = false; clearTimeout(timer); };
  }, [filters, offset, request, revision, useInitial]);

  const page = useInitial ? initial : result?.request === request && result.revision === revision ? result.page : undefined;
  function filter(next: Partial<DirectoryFilters>) {
    setNotice("");
    setRequest({ filters: { ...filters, ...next }, offsets: [0] });
  }
  function move(next: number[]) {
    setNotice("");
    setRequest({ filters, offsets: next });
  }
  return <>
    <S.Toolbar>
      <S.Control type="search" aria-label="Buscar nome ou e-mail" placeholder="Buscar nome ou e-mail" maxLength={150}
        value={filters.query} onChange={event => filter({ query: event.target.value })} />
      <S.Select aria-label="Filtrar por papel" value={filters.role} onChange={event => filter({ role: event.target.value as DirectoryFilters["role"] })}>
        <option value="">Todos os papéis</option>{ACCESS_ROLES.map(role => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
      </S.Select>
      <S.Select aria-label="Filtrar por situação" value={filters.status} onChange={event => filter({ status: event.target.value as DirectoryFilters["status"] })}>
        <option value="">Todas as situações</option>{Object.entries(statusLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
      </S.Select>
    </S.Toolbar>
    {notice && <S.Alert role="status" $success>{notice}</S.Alert>}
    {page === undefined ? <S.Empty role="status">Carregando usuários…</S.Empty>
      : page === null ? <S.Alert role="alert">Não foi possível carregar os usuários. <button type="button" onClick={() => setRequest({ ...request })}>Tentar novamente</button></S.Alert>
      : <S.AccessList>{page.items.length ? page.items.map(access => <AccessCard key={access.id} access={access}
        canExpand={canUpdate || (canManage && access.role !== "ACCOUNTANT") ||
          (canFinance && access.scope === "CHURCH" && access.role !== "ADMIN" && access.status === "ACTIVE")}
        onSaved={impact => { setNotice("Acesso atualizado com sucesso."); accessSaved(impact); }} />)
        : <S.Empty>Nenhum usuário encontrado com estes filtros.</S.Empty>}</S.AccessList>}
    {(offsets.length > 1 || page?.next != null) && <S.Pager aria-label="Páginas de usuários">
      <S.Button type="button" $secondary disabled={offsets.length === 1} onClick={() => move(offsets.slice(0, -1))}>Anterior</S.Button>
      <span>Página {offsets.length}</span>
      <S.Button type="button" $secondary disabled={page?.next == null} onClick={() => { if (page?.next != null) move([...offsets, page.next]); }}>Próxima</S.Button>
    </S.Pager>}
  </>;
}
