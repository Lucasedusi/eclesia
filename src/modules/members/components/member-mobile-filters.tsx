"use client";

import { Suspense, use, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { memberStatusOptions, memberTypeOptions } from "../constants/member-form-options";
import type { MemberFilters, MemberListParams } from "../types/member.types";
import styles from "./member-mobile.module.css";

const sortOptions = [
  { value: "name_asc", label: "Nome A–Z" }, { value: "name_desc", label: "Nome Z–A" },
  { value: "recent", label: "Mais recentes" }, { value: "oldest", label: "Mais antigos" },
  { value: "code", label: "Código" },
];
const catalogFields = [
  { key: "regionId", catalog: "regions", label: "Regional", all: "Todas as regionais" },
  { key: "congregationId", catalog: "congregations", label: "Congregação", all: "Todas as congregações" },
  { key: "roleId", catalog: "roles", label: "Cargo", all: "Todos os cargos" },
] as const;

type Catalog = Promise<MemberFilters | null>;
type FilterValues = Pick<MemberListParams, "regionId" | "congregationId" | "roleId" | "status" | "memberType" | "archived" | "sort" | "importBatchId">;
type Apply = (changes: Partial<FilterValues>) => void;
const cleared: FilterValues = { regionId: "", congregationId: "", roleId: "", status: "", memberType: "", archived: false, sort: "name_asc", importBatchId: "" };

function CatalogLabel({ filters, field, value }: { filters: Catalog; field: typeof catalogFields[number]; value: string }) {
  return use(filters)?.[field.catalog].find(option => option.value === value)?.label ?? field.label;
}

export function MemberFilterChips({ params, filters, onApply }: { params: FilterValues; filters: Catalog; onApply: Apply }) {
  const chips = [
    ...catalogFields.filter(field => params[field.key]).map(field => ({
      key: field.key, label: <Suspense fallback={field.label}><CatalogLabel filters={filters} field={field} value={params[field.key]} /></Suspense>,
    })),
    ...[
      { key: "status", label: memberStatusOptions.find(option => option.value === params.status)?.label },
      { key: "memberType", label: memberTypeOptions.find(option => option.value === params.memberType)?.label },
      { key: "archived", label: params.archived && "Arquivados" },
      { key: "importBatchId", label: params.importBatchId && "Lote de importação" },
      { key: "sort", label: params.sort !== "name_asc" && sortOptions.find(option => option.value === params.sort)?.label },
    ].filter(item => item.label),
  ];
  if (!chips.length) return null;
  return <div className={styles.chips} aria-label="Filtros aplicados">
    {chips.map(chip => <button key={chip.key} type="button" onClick={() => onApply({ [chip.key]: cleared[chip.key as keyof FilterValues] })}>
      <span className="sr-only">Remover filtro </span>{chip.label}<X aria-hidden size={14} />
    </button>)}
  </div>;
}

function CatalogFields({ filters, draft, change }: {
  filters: Catalog; draft: FilterValues; change: Apply;
}) {
  const options = use(filters);
  return catalogFields.map(field => <label key={field.key}>{field.label}
    <select value={draft[field.key]} disabled={!options} onChange={event => change({ [field.key]: event.target.value })}>
      <option value="">{options ? field.all : "Opções indisponíveis"}</option>
      {options?.[field.catalog].map(item => <option value={item.value} key={item.value}>{item.label}</option>)}
    </select>
  </label>);
}

export function MemberFilterSheet({ params, filters, onApply, onClose }: {
  params: MemberListParams; filters: Catalog; onApply: Apply; onClose: () => void;
}) {
  const [draft, setDraft] = useState<FilterValues>(() => ({
    regionId: params.regionId, congregationId: params.congregationId, roleId: params.roleId,
    status: params.status, memberType: params.memberType, archived: params.archived, sort: params.sort, importBatchId: params.importBatchId,
  }));
  const change: Apply = changes => setDraft(current => ({ ...current, ...changes }));
  return <Modal title="Filtros de membros" className={styles.sheet} onClose={onClose}
    footer={<><Button variant="outline" onClick={() => setDraft(cleared)}>Limpar</Button>
      <Button onClick={() => { onApply(draft); onClose(); }}>Aplicar filtros</Button></>}>
    <div className={styles.fields}>
      <label>Situação<select value={draft.status} onChange={e => change({ status: e.target.value })}>
        <option value="">Todas as situações</option>
        {memberStatusOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select></label>
      <Suspense fallback={<p role="status">Carregando filtros…</p>}><CatalogFields filters={filters} draft={draft} change={change} /></Suspense>
      <label>Tipo de cadastro<select value={draft.memberType} onChange={e => change({ memberType: e.target.value })}>
        <option value="">Todos os tipos</option>
        {memberTypeOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select></label>
      <label>Cadastros<select value={draft.archived ? "archived" : "current"} onChange={e => change({ archived: e.target.value === "archived", status: e.target.value === "archived" ? "" : "ACTIVE" })}>
        <option value="current">Cadastros atuais</option><option value="archived">Arquivados</option>
      </select></label>
      <label>Ordenação<select value={draft.sort} onChange={e => change({ sort: e.target.value as FilterValues["sort"] })}>
        {sortOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select></label>
    </div>
  </Modal>;
}
