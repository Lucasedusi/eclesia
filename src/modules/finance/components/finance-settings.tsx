"use client";
import { AccountingPlanWorkspace } from "../accounting-plan/workspace";
import { FinanceSelect } from "./finance-select";
import { FinanceDeliveryDeadline } from "./finance-delivery-deadline";
import type { DeliveryRule } from "../types/finance-administrative.types";
import { FinanceEmpty } from "./finance-empty";
import { FinanceSkeleton } from "./finance-skeleton";
import { useFinanceNavigation } from "./finance-shell";
import { formatFinanceMonth } from "../utils/finance-period";
import { normalizeCategoryName } from "../utils/finance-category-name";
import { useRef, useState } from "react";
import { Plus, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  FinanceCatalogs,
  CatalogItem,
} from "../types/finance-catalog.types";
import type { FinanceUnit } from "../types/finance.types";
import type { StatementRuleSet } from "../types/finance-statement.types";
import {
  FinanceCatalogForm,
  type CatalogEntity,
  methodLabels,
} from "./finance-catalog-form";
import { FinanceRuleEditor } from "./finance-rule-editor";
export function FinanceSettings({
  initialArea,
  canConfigureAccounting,
  deliveryRules,
  latestStatementMonth,
  currentMonth,
  catalogs,
  unit,
  month,
  roles,
  rules,
  units,
}: {
  initialArea?: "DELIVERY";
  canConfigureAccounting?: boolean;
  deliveryRules: DeliveryRule[];
  latestStatementMonth: string | null;
  currentMonth: string;
  catalogs: FinanceCatalogs;
  unit: string;
  month: string;
  roles: { id: string; name: string }[];
  rules: StatementRuleSet[];
  units: FinanceUnit[];
}) {
  const { isPending } = useFinanceNavigation();
  const [rulesDirty, setRulesDirty] = useState(false);
  const [tab, setTab] = useState<CatalogEntity | "RULES" | "DELIVERY" | "ACCOUNTING">(
      initialArea ?? "DEPARTMENT",
    ),
    [editing, setEditing] = useState<{
      entity: CatalogEntity;
      id?: string;
    } | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const searchInput = useRef<HTMLInputElement>(null);
  const query = normalizeCategoryName(search);
  const filteringCategories = tab === "CATEGORY" && Boolean(query || status !== "ALL");
  const tabs = [
    { id: "DEPARTMENT", label: "Departamentos" },
    { id: "CATEGORY", label: "Categorias" },
    { id: "CLASSIFICATION", label: "Classificações" },
    { id: "PAYMENT_METHOD", label: "Formas de pagamento" },
    { id: "RULES", label: "Regras do demonstrativo" },
    { id: "DELIVERY", label: "Prazo de entrega" },
    { id: "ACCOUNTING", label: "Contabilidade" },
  ] as const;
  const rows: CatalogItem[] =
    tab === "DEPARTMENT"
      ? catalogs.departments
      : tab === "CATEGORY"
        ? catalogs.categories.filter((category) =>
            (status === "ALL" || category.status === status) && normalizeCategoryName(category.name).includes(query))
        : tab === "CLASSIFICATION"
          ? catalogs.classifications
          : tab === "PAYMENT_METHOD"
            ? catalogs.paymentMethods
            : [];
  function details(id: string) {
    if (tab === "DEPARTMENT") {
      const d = catalogs.departments.find((v) => v.id === id),
        version = d?.baseVersions.find((v) => v.effectiveMonth <= month);
      return version
        ? `${version.participatesInBase ? "Participa da base" : "Apenas no relatório"} · desde ${formatFinanceMonth(version.effectiveMonth)}`
        : "Configure a participação na base";
    }
    if (tab === "CATEGORY") {
      const c = catalogs.categories.find((v) => v.id === id)!;
      return `${c.direction === "INCOME" ? "Entrada" : c.direction === "EXPENSE" ? "Saída" : "Entrada e saída"}${c.isTithe ? " · Dízimo" : ""}${c.isOffering ? " · Oferta" : ""}${c.requiresPerson ? " · Pessoa obrigatória" : ""}`;
    }
    if (tab === "PAYMENT_METHOD")
      return methodLabels[
        catalogs.paymentMethods.find((v) => v.id === id)!.kind
      ];
    return "Classificação ajustável no lançamento";
  }
  return (
    <div className="stack" data-finance-dirty={tab === "DELIVERY" && rulesDirty}>
      <div className="row spread finance-mobile-page-heading">
        <div>
          <h1>Configurações financeiras</h1>
          <p className="muted">
            Cadastros do campo e regras próprias de cada congregação.
          </p>
        </div>
      </div>
      <div
        className="tabs finance-settings-tabs"
        aria-label="Áreas das configurações financeiras"
      >
        {tabs.filter(t => t.id !== "ACCOUNTING" || canConfigureAccounting).map((t) => (
          <button
            key={t.id}
            aria-pressed={tab === t.id}
            onClick={() => {
              if (t.id === tab) return;
              if (
                rulesDirty &&
                !window.confirm("Descartar as alterações nas regras?")
              )
                return;
              setRulesDirty(false);
              setTab(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "ACCOUNTING" ? <AccountingPlanWorkspace /> : tab === "DELIVERY" ? (
        <FinanceDeliveryDeadline
          key={Math.max(0, ...deliveryRules.map((r) => r.revision))}
          rules={deliveryRules}
          currentMonth={currentMonth}
          onDirtyChange={setRulesDirty}
        />
      ) : tab === "RULES" ? (
        <FinanceRuleEditor
          key={`${unit}-${month}-${rules[0]?.id ?? "new"}`}
          latestStatementMonth={latestStatementMonth}
          currentMonth={currentMonth}
          unit={unit}
          month={month}
          rules={rules}
          units={units}
          onDirtyChange={setRulesDirty}
        />
      ) : (
        <section className="card stack finance-settings-catalog">
          <div className="row spread finance-secondary-heading finance-settings-heading">
            <h2>{tabs.find((t) => t.id === tab)?.label}</h2>
            <Button onClick={() => setEditing({ entity: tab })}>
              <Plus size={16} />
              Novo cadastro
            </Button>
          </div>
          {tab === "CATEGORY" && (
            <div className="finance-category-filters">
              <label>Buscar categoria
                <span className="finance-search-input">
                  <input ref={searchInput} type="text" role="searchbox" aria-label="Buscar categoria" value={search} maxLength={120} placeholder="Nome da categoria" onChange={(event) => setSearch(event.target.value)} />
                  {search && <button type="button" aria-label="Limpar busca" onClick={() => {
                    setSearch("");
                    searchInput.current?.focus();
                  }}><X size={16} /></button>}
                </span>
              </label>
              <FinanceSelect label="Situação" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="ALL">Todas</option>
                <option value="ACTIVE">Ativas</option>
                <option value="INACTIVE">Inativas</option>
              </FinanceSelect>
            </div>
          )}
          <div
            className={tab === "CATEGORY" ? "table-scroll finance-category-results" : "table-scroll"}
            role={tab === "CATEGORY" ? "region" : undefined}
            aria-label={tab === "CATEGORY" ? "Resultados de categorias" : undefined}
            tabIndex={tab === "CATEGORY" ? 0 : undefined}
          >
            {isPending ? (
              <FinanceSkeleton table />
            ) : rows.length === 0 ? (
              <FinanceEmpty>
                {filteringCategories ? "Nenhuma categoria corresponde aos filtros." : "Nenhum cadastro por aqui. Comece adicionando o primeiro."}
              </FinanceEmpty>
            ) : (
              <table className="finance-mobile-card-table finance-settings-table">
                <colgroup>
                  <col />
                  <col />
                  <col />
                  <col />
                </colgroup>
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Configuração</th>
                    <th>Situação</th>
                    <th>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Nome">
                        <strong>{r.name}</strong>
                      </td>
                      <td className="muted" data-label="Configuração">
                        {details(r.id)}
                      </td>
                      <td data-label="Situação">
                        <span className="badge" data-tone={tab === "DEPARTMENT" && r.status === "INACTIVE" ? "inactive" : undefined}>
                          {r.status === "ACTIVE" ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td data-label="Ações">
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`Editar ${r.name}`}
                          onClick={() => setEditing({ entity: tab, id: r.id })}
                        >
                          <Pencil size={14} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}
      {editing && (
        <FinanceCatalogForm
          {...editing}
          unit={unit}
          month={month}
          catalogs={catalogs}
          roles={roles}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
