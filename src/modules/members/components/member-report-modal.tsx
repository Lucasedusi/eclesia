"use client";
import { Suspense, use, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Footer } from "@/components/ui/modal.styles";
import { memberStatusOptions } from "../constants/member-form-options";
import { canUseMemberReportField, MEMBER_REPORT_OPTIONAL_FIELDS, MEMBER_REPORT_TITLES, type MemberReportOptionalKey } from "../constants/member-report-fields";
import type { useMemberReport } from "../hooks/use-member-report";
import type { MemberCapabilities, MemberFilters, MemberListParams } from "../types/member.types";
import { memberReportRequestSchema } from "../validations/member-report.schemas";
import * as S from "./member-report.styles";
import styles from "./member-report-dialog.module.css";

type Props = { params: MemberListParams; filters: Promise<MemberFilters | null>; capabilities: MemberCapabilities; report: ReturnType<typeof useMemberReport> };
const hints = {
  simplified: "Matrícula, nome do membro, congregação, WhatsApp e cargo.",
  complete: "Todos os campos do cadastro disponíveis para o seu acesso, em uma planilha. Não inclui observações pastorais restritas.",
  custom: "Matrícula e nome são fixos. Escolha até quatro campos adicionais, na ordem em que devem aparecer.",
  roles: "Veja a quantidade e o percentual de pessoas por cargo em cada congregação. Quando houver mais de uma, o relatório inclui o consolidado geral.",
};

type RoleFilters = Pick<MemberListParams, "status" | "congregationId" | "regionId" | "roleId">;
function RoleReportFilters({ filters, values, change }: {
  filters: Props["filters"]; values: RoleFilters; change: (next: RoleFilters) => void;
}) {
  const catalog = use(filters);
  const fields = [
    { key: "regionId", label: "Regional", all: "Todas as regionais", options: catalog?.regions },
    { key: "congregationId", label: "Congregação", all: "Todas as congregações", options: catalog?.congregations },
    { key: "status", label: "Situação", all: "Todas as situações", options: memberStatusOptions },
    { key: "roleId", label: "Cargo", all: "Todos os cargos", options: catalog?.roles },
  ] as const;
  return <>
    <S.Choices>
      {fields.map(({ key, label, all, options }) => (
        <S.Field key={key}>{label}
          <S.SelectBox>
            <S.SelectControl aria-label={label} value={values[key]} disabled={!options?.length}
              onChange={event => change({ ...values, [key]: event.target.value })}>
              <option value="">{all}</option>
              {options?.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
            </S.SelectControl>
          </S.SelectBox>
        </S.Field>
      ))}
    </S.Choices>
    <S.Hint>Os filtros acima valem só para este relatório. Cada pessoa conta uma vez, pelo cargo atual. Cadastros arquivados ficam de fora.</S.Hint>
  </>;
}

export function MemberReportOptions({ params, filters, capabilities, report }: Props) {
  const [kind, setKind] = useState<keyof typeof hints>("simplified");
  const [roleFilters, setRoleFilters] = useState<RoleFilters>({ status: "ACTIVE", congregationId: "", regionId: "", roleId: "" });
  const [useFilters, setUseFilters] = useState(false);
  const [format, setFormat] = useState<"pdf" | "xlsx">("pdf");
  const [fields, setFields] = useState<MemberReportOptionalKey[]>(["congregation", "whatsapp"]);
  const { busy, feedback, download, setFeedback } = report;
  const available = MEMBER_REPORT_OPTIONAL_FIELDS.filter((field) => canUseMemberReportField(field, capabilities));
  const groups = [...new Set(available.map((field) => field.group))];
  function generate() {
    const { search, congregationId, regionId, roleId, status, memberType, importBatchId, archived, sort } = params;
    const input = memberReportRequestSchema.safeParse(kind === "roles" ? { kind, format, filters: roleFilters } : {
      kind, format: kind === "complete" ? "xlsx" : format, ...(kind === "custom" ? { fields } : {}),
      ...(useFilters ? { filters: { search, congregationId, regionId, roleId, status, memberType, importBatchId, archived, sort } } : {}),
    });
    if (!input.success) { setFeedback({ error: true, message: kind === "roles" ? "Revise os filtros do relatório." : "Revise os filtros da tela e escolha até quatro campos adicionais." }); return; }
    void download(input.data);
  }
  return <><div className={styles.options}>
    <S.Content aria-busy={busy}>
      <S.Options disabled={busy}>
        <S.Field>Modelo<S.SelectBox><S.SelectControl aria-label="Modelo" value={kind} onChange={(e) => { const next = e.target.value as typeof kind; setKind(next); if (next === "complete") setFormat("xlsx"); setFeedback(null); }}>
          <option value="simplified">Listagem simplificada</option><option value="complete">Listagem completa</option><option value="custom">Listagem personalizada</option>
          {capabilities.exportRoleSummary && <option value="roles">{MEMBER_REPORT_TITLES.roles}</option>}
        </S.SelectControl></S.SelectBox></S.Field>
        <S.Hint>{hints[kind]}</S.Hint>
      </S.Options>
      {kind === "roles" ? <S.Options disabled={busy}>
        <Suspense fallback={<S.Hint role="status">Carregando filtros…</S.Hint>}>
          <RoleReportFilters filters={filters} values={roleFilters} change={next => { setRoleFilters(next); setFeedback(null); }} />
        </Suspense>
      </S.Options> : <S.Options disabled={busy}>
        <S.Field>Filtros<S.SelectBox><S.SelectControl aria-label="Filtros" value={useFilters ? "FILTERED" : "ALL"} onChange={(e) => { setUseFilters(e.target.value === "FILTERED"); setFeedback(null); }}>
          <option value="ALL">Todos os membros não arquivados</option><option value="FILTERED">Resultados filtrados na tela</option>
        </S.SelectControl></S.SelectBox></S.Field>
        <S.Hint>{useFilters ? `Inclui todas as páginas e mantém a ordenação da tela.${params.archived ? " Somente membros arquivados." : ""}` : "Inclui todos os membros permitidos pelo seu acesso, em ordem alfabética."}</S.Hint>
      </S.Options>}
      <S.Options disabled={busy}>
        <S.Field>Formato<S.SelectBox><S.SelectControl aria-label="Formato" value={kind === "complete" ? "xlsx" : format} disabled={kind === "complete"} onChange={(e) => { setFormat(e.target.value === "xlsx" ? "xlsx" : "pdf"); setFeedback(null); }}>
          {kind !== "complete" && <option value="pdf">PDF · pronto para impressão</option>}<option value="xlsx">Excel · planilha .xlsx</option>
        </S.SelectControl></S.SelectBox></S.Field>
        {kind === "complete" && <S.Hint>A listagem completa está disponível somente em Excel devido à quantidade de colunas.</S.Hint>}
      </S.Options>
      {kind === "custom" && <S.Options disabled={busy}><legend>Campos da listagem · {fields.length} de 4 adicionais</legend>
        <S.FieldGroup><S.Choices>{["Matrícula", "Nome do membro"].map((label) => <S.Choice key={label} $selected><input type="checkbox" checked disabled /><strong>{label}<small>Campo fixo</small></strong></S.Choice>)}</S.Choices></S.FieldGroup>
        {groups.map((group) => <S.FieldGroup key={group}><h3>{group}</h3><S.Choices>{available.filter((f) => f.group === group).map((field) => {
          const key = field.key as MemberReportOptionalKey, selected = fields.includes(key);
          return <S.Choice key={key} $selected={selected}><input type="checkbox" checked={selected} disabled={!selected && fields.length === 4} onChange={(e) => { setFields(e.target.checked ? [...fields, key] : fields.filter((f) => f !== key)); setFeedback(null); }} /><strong>{field.label}{selected && <small>Coluna {fields.indexOf(key) + 3}</small>}</strong></S.Choice>;
        })}</S.Choices></S.FieldGroup>)}
      </S.Options>}
      {feedback && <S.Feedback $error={feedback.error} role={feedback.error ? "alert" : "status"}>{feedback.message}</S.Feedback>}
    </S.Content>
  </div><Footer><Button onClick={generate} loading={busy} disabled={busy}><Download size={16} />{busy ? "Gerando listagem…" : kind === "complete" || format === "xlsx" ? "Baixar Excel" : "Baixar PDF"}</Button></Footer></>;
}
