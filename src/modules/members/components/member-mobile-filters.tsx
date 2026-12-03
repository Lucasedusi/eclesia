"use client";

import { Suspense, use, useState } from "react";
import { Select } from "./members.styles";
import { Button } from "@/components/ui/button";
import { MemberPanel } from "./member-details-dialog.styles";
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
type FilterValues = Pick<MemberListParams, "regionId" | "congregationId" | "roleId" | "status" | "memberType" | "archived" | "sort" | "importBatchId" | "pageSize">;
type Apply = (changes: Partial<FilterValues>) => void;
const cleared: Omit<FilterValues, "pageSize"> = { regionId: "", congregationId: "", roleId: "", status: "", memberType: "", archived: false, sort: "name_asc", importBatchId: "" };

function CatalogLabel({ filters, field, value }: { filters: Catalog; field: typeof catalogFields[number]; value: string }) {
  return use(filters)?.[field.catalog].find(option => option.value === value)?.label ?? field.label;
}

export function getMemberFilterChips(params: FilterValues, filters: Catalog) {
  return [
    ...catalogFields.filter(field => params[field.key]).map(field => ({
      key: field.key, remove: { [field.key]: "" },
      label: <Suspense fallback={field.label}><CatalogLabel filters={filters} field={field} value={params[field.key]} /></Suspense>,
    })),
    ...[
      { key: "status", remove: { status: "" }, label: params.status !== "ACTIVE" && memberStatusOptions.find(option => option.value === params.status)?.label },
      { key: "memberType", remove: { memberType: "" }, label: memberTypeOptions.find(option => option.value === params.memberType)?.label },
      { key: "archived", remove: { archived: false }, label: params.archived && "Arquivados" },
      { key: "importBatchId", remove: { importBatchId: "" }, label: params.importBatchId && "Lote de importação" },
      { key: "sort", remove: { sort: "name_asc" as const }, label: params.sort !== "name_asc" && sortOptions.find(option => option.value === params.sort)?.label },
    ].filter(item => item.label),
  ];
}

function CatalogFields({ options, draft, change }: {
  options: MemberFilters | null | undefined; draft: FilterValues; change: Apply;
}) {
  return catalogFields.map(field => <Select key={field.key} label={field.label} value={draft[field.key]} disabled={!options} onChange={event => change({ [field.key]: event.target.value })}>
      <option value="">{options === undefined ? "Carregando…" : options ? field.all : "Opções indisponíveis"}</option>
      {options?.[field.catalog].map(item => <option value={item.value} key={item.value}>{item.label}</option>)}
  </Select>);
}

function LoadedCatalog({ filters, ...props }: { filters: Catalog; draft: FilterValues; change: Apply }) {
  return <CatalogFields options={use(filters)} {...props} />;
}

export function MemberFilterSheet({ params, filters, onApply, onClose }: {
  params: MemberListParams; filters: Catalog; onApply: Apply; onClose: () => void;
}) {
  const [draft, setDraft] = useState<FilterValues>(() => ({
    pageSize: params.pageSize, regionId: params.regionId, congregationId: params.congregationId, roleId: params.roleId,
    status: params.status, memberType: params.memberType, archived: params.archived, sort: params.sort, importBatchId: params.importBatchId,
  }));
  const change: Apply = changes => setDraft(current => ({ ...current, ...changes }));
  return <MemberPanel title="Filtros de membros" onClose={onClose}
    footer={<div className={styles.applyFilters}><Button onClick={() => { onApply(draft); onClose(); }}>Aplicar filtros</Button></div>}>
    <div className={styles.fields}>
      <Select label="Situação" value={draft.status} onChange={e => change({ status: e.target.value })}>
        <option value="">Todas as situações</option>
        {memberStatusOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </Select>
      <Suspense fallback={<CatalogFields options={undefined} draft={draft} change={change} />}>
        <LoadedCatalog filters={filters} draft={draft} change={change} />
      </Suspense>
      <Select label="Tipo de cadastro" value={draft.memberType} onChange={e => change({ memberType: e.target.value })}>
        <option value="">Todos os tipos</option>
        {memberTypeOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </Select>
      <Select label="Cadastros" value={draft.archived ? "archived" : "current"} onChange={e => change({ archived: e.target.value === "archived", status: e.target.value === "archived" ? "" : "ACTIVE" })}>
        <option value="current">Cadastros atuais</option><option value="archived">Arquivados</option>
      </Select>
      <Select label="Registros por página" value={draft.pageSize} onChange={e => change({ pageSize: Number(e.target.value) as FilterValues["pageSize"] })}>
        {[20, 50, 100].map(size => <option key={size} value={size}>{size} por página</option>)}
      </Select>
      <Select label="Ordenação" value={draft.sort} onChange={e => change({ sort: e.target.value as FilterValues["sort"] })}>
        {sortOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </Select>
      <Button variant="outline" onClick={() => setDraft({ ...cleared, pageSize: draft.pageSize })}>Limpar</Button>
    </div>
  </MemberPanel>;
}
