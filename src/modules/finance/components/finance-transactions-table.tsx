"use client";
import { useFinanceReview } from "../hooks/use-finance-resume";
import { FinanceSelect } from "./finance-select";
import { FinanceEmpty } from "./finance-empty";
import { useFinanceNavigation } from "./finance-shell";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { usePathname } from "next/navigation";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Funnel,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FinanceEntryCatalogs } from "../types/finance-catalog.types";
import type {
  FinanceTransactionPage,
  FinanceTransactionRow,
  FinanceTransactionDetail,
} from "../types/finance-query.types";
import type { FinanceFilters } from "../validations/finance-query.schemas";
import { formatMoney } from "../utils/finance-money";
import { getFinanceTransactionAction } from "../actions/finance-query.actions";
import { FinanceTransactionDetails, type DetailActions } from "./finance-transaction-details";
import { FinanceSkeletonRows } from "./finance-skeleton";
import { FinanceMobileTransactionCards } from "./finance-mobile-transaction-cards";
import { FinanceTransactionAmount, FinanceTransactionPayment } from "./finance-transaction-cells";

export function FinanceTransactionsTable({
  result,
  initialDetail,
  canIssueReceipts,
  catalogs,
  unit,
  month,
  filters,
  actions,
  detailActions,
}: {
  result: FinanceTransactionPage;
  canIssueReceipts: boolean;
  initialDetail?: FinanceTransactionDetail | null;
  catalogs: FinanceEntryCatalogs;
  unit: string;
  month: string;
  filters: FinanceFilters;
  actions?: React.ReactNode;
  detailActions?: (
    t: FinanceTransactionDetail,
  ) => DetailActions;
}) {
  const { navigate, isPending, filtering } = useFinanceNavigation(),
    path = usePathname(),
    sequence = useRef(0),
    [detail, setDetail] = useState<FinanceTransactionDetail | null>(initialDetail ?? null),
    [preview, setPreview] = useState<FinanceTransactionRow | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState<string | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const [request, setRequest] = useState<{ direction: string; page: number | null }>({ direction: filters.direction, page: null });
  const activeDirection = filtering ? request.direction : filters.direction;
  const paginating = filtering && request.page !== null;
  const filterForm = useRef<HTMLFormElement>(null);
  useEffect(() => {
    for (const select of filterForm.current?.querySelectorAll("select[name]") ?? []) {
      if (select instanceof HTMLSelectElement && select.name !== "direction")
        select.value = String(filters[select.name as keyof FinanceFilters] ?? "");
    }
  }, [filters]);
  const advancedFilterCount = [
    filters.status !== "ALL",
    filters.titheClassificationId,
    filters.departmentId,
    filters.categoryId,
    filters.cashboxId,
    filters.paymentMethodId,
    filters.memberId,
  ].filter(Boolean).length;
  const desktopFilterCount = advancedFilterCount + Number(filters.direction !== "ALL");
  const hasActiveFilters = desktopFilterCount > 0;
  function filter(data: FormData, page: number | null = null) {
    setRequest({ direction: String(data.get("direction") || "ALL"), page });
    const query = new URLSearchParams({ unidade: unit, mes: month });
    if (filters.dateFrom && filters.dateTo) {
      query.set("dateFrom", filters.dateFrom);
      query.set("dateTo", filters.dateTo);
    }
    for (const [k, v] of data)
      if (typeof v === "string" && v && v !== "ALL") query.set(k, v);
    navigate(`${path}?${query}`, "results");
  }
  function changeFilter(event: ChangeEvent<HTMLSelectElement>) {
    if (event.currentTarget.form) filter(new FormData(event.currentTarget.form));
  }
  function paginate(page: number) {
    const data = new FormData();
    Object.entries(filters).forEach(([k, v]) => {
      if (k !== "month" && v) data.set(k, String(v));
    });
    data.set("page", String(page));
    filter(data, page);
  }
  function closeDetail() {
    sequence.current++;
    setDetail(null);
    setPreview(null);
    setError("");
    setLoading(null);
  }
  async function openDetail(summary: FinanceTransactionRow) {
    const { id } = summary;
    if (loading === id) return;
    const request = ++sequence.current;
    setDetail(null);
    setPreview(summary);
    setLoading(id);
    setError("");
    try {
      const response = await getFinanceTransactionAction(unit, id);
      if (request !== sequence.current) return;
      if (response.ok) setDetail(response.data);
      else setError(response.message);
    } catch {
      if (request === sequence.current) setError("Não foi possível abrir o lançamento. Toque novamente para tentar.");
    } finally {
      if (request === sequence.current) setLoading(null);
    }
  }
  const selectedTransaction = detail ?? preview;
  useFinanceReview(() => {
    if (selectedTransaction && !loading) void openDetail(selectedTransaction);
  });
  const resetButtons = <>
    <Button className="finance-desktop-only finance-filter-reset" variant="ghost" size="sm" onClick={() => filter(new FormData())}>
      <X size={14} />Limpar filtros
    </Button>
    {advancedFilterCount > 0 && (
      <Button className="finance-mobile-only finance-filter-reset" variant="ghost" size="sm" onClick={() => {
        const data = new FormData(filterForm.current!);
        for (const key of ["status", "titheClassificationId", "departmentId", "categoryId", "cashboxId", "paymentMethodId", "memberId"]) data.delete(key);
        filter(data);
      }}>
        <X size={14} />Limpar filtros
      </Button>
    )}
  </>;
  return (
    <div className="stack">
      <div className="row spread finance-transactions-heading">
        <div className="finance-mobile-page-heading">
          <h1>Lançamentos</h1>
          <p className="muted">Entradas e saídas do mês, sempre à mão.</p>
        </div>
        {actions}
      </div>
      <section className="card stack finance-transactions-list">
        <form
          className="stack"
          ref={filterForm}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const search = String(data.get("search") ?? "").trim();
            if (!search) return;
            data.set("search", search);
            filter(data);
          }}
        >
          <div className="row finance-filter-bar">
            <label style={{ flex: 1, minWidth: 200 }}>
              <span className="finance-search-label">Buscar</span>
              <TransactionSearch
                initialValue={filters.search ?? ""}
                busy={isPending}
                onClear={() => {
                  const data = new FormData(filterForm.current!);
                  data.delete("search");
                  filter(data);
                }}
              />
            </label>
            <button
              type="button"
              className="finance-filter-toggle finance-mobile-only"
              aria-label={advancedFilterCount ? `Filtros, ${filterCountLabel(advancedFilterCount)}` : "Filtros"}
              aria-expanded={advanced}
              aria-controls="finance-advanced-filters"
              onClick={() => setAdvanced(!advanced)}
            >
              <Funnel size={18} aria-hidden="true" />
              {advancedFilterCount > 0 && (
                <span className="finance-active-filter-count" aria-hidden="true">{advancedFilterCount}</span>
              )}
            </button>
            <Button type="submit" className="finance-desktop-only" style={{ alignSelf: "end" }}>
              <Search size={16} /> Filtrar
            </Button>
            <Button
              type="button"
              variant="outline"
              className="finance-filter-toggle finance-desktop-only"
              aria-expanded={advanced}
              aria-controls="finance-advanced-filters"
              onClick={() => setAdvanced(!advanced)}
              style={{ alignSelf: "end" }}
            >
              <SlidersHorizontal size={16} />
              <span>Mais Filtros</span>
              {desktopFilterCount > 0 && (
                <span>{filterCountLabel(desktopFilterCount)}</span>
              )}
            </Button>
          </div>
          <div className="finance-mobile-nature" role="group" aria-label="Filtrar movimento">
            {[
              { label: "Todos", value: "ALL" },
              { label: "Entradas", value: "INCOME" },
              { label: "Saídas", value: "EXPENSE" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={activeDirection === option.value}
                onClick={() => {
                  const data = new FormData(filterForm.current!);
                  data.set("direction", option.value);
                  filter(data);
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div id="finance-advanced-filters" hidden={!advanced}>
            <div className="grid finance-transaction-filter-grid">
              <FinanceSelect label="Movimento" fieldClassName="finance-advanced-direction" name="direction" value={activeDirection} onChange={changeFilter}>
                <option value="ALL">Todos</option>
                <option value="INCOME">Entradas</option>
                <option value="EXPENSE">Saídas</option>
              </FinanceSelect>
              <FinanceSelect label="Situação" name="status" onChange={changeFilter} defaultValue={filters.status}>
                <option value="ALL">Todas</option>
                <option value="CONFIRMED">Confirmados</option>
                <option value="CANCELLED">Cancelados</option>
              </FinanceSelect>
              {[
                {
                  name: "titheClassificationId",
                  label: "Classificação do dízimo",
                  items: catalogs.classifications,
                },
                {
                  name: "departmentId",
                  label: "Departamento",
                  items: catalogs.departments,
                },
                {
                  name: "categoryId",
                  label: "Categoria",
                  items: catalogs.categories,
                },
                {
                  name: "cashboxId",
                  label: "Caixa ou conta",
                  items: catalogs.cashboxes,
                },
                {
                  name: "paymentMethodId",
                  label: "Forma de pagamento",
                  items: catalogs.paymentMethods,
                },
              ].map((f) => (
                <FinanceSelect label={f.label} key={f.name}
                  name={f.name}
                  onChange={changeFilter}
                  defaultValue={filters[f.name as keyof FinanceFilters] ?? ""}
                >
                  <option value="">Todos</option>
                  {f.items.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                      {v.status === "INACTIVE" ? " (inativo)" : ""}
                    </option>
                  ))}
                </FinanceSelect>
              ))}
              {advanced && (!filters.search || hasActiveFilters) && resetButtons}
            </div>
          </div>
          {!advanced && hasActiveFilters && resetButtons}
        </form>
        <div className="row spread notice finance-filter-totals finance-desktop-only">
          <span>
            {result.totalCount} resultado{result.totalCount !== 1 ? "s" : ""}
          </span>
          <span className="finance-desktop-only">
            Entradas filtradas{" "}
            <strong>{formatMoney(result.filteredIncomeCents)}</strong>
          </span>
          <span className="finance-desktop-only">
            Saídas filtradas{" "}
            <strong>{formatMoney(result.filteredExpenseCents)}</strong>
          </span>
        </div>
        {error && !preview && <div role="alert">{error}</div>}
        <div className="finance-list-results finance-transaction-results" aria-busy={filtering}>
          {filtering && (
            <div className="finance-pagination-skeleton" role="status" aria-label={paginating ? `Carregando página ${request.page}` : "Buscando lançamentos"}>
              <FinanceSkeletonRows amounts count={result.items.length || 3} overlay />
            </div>
          )}
          <div className="finance-transaction-results-content" inert={filtering}>
            {result.items.length === 0 ? (
              <FinanceEmpty>
                Nenhum lançamento encontrado. Confira o mês e os filtros
                selecionados.
              </FinanceEmpty>
            ) : (
              <>
                <FinanceMobileTransactionCards
                  items={result.items}
                  onOpen={openDetail}
                />
                <div className="table-scroll finance-desktop-transactions">
                <table>
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Lançamento</th>
                      <th>Pagamento</th>
                      <th>Departamento</th>
                      <th style={{ textAlign: "right" }}>Valor</th>
                      <th>
                        <span className="sr-only">Detalhes</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.items.map((t) => (
                      <tr
                        key={t.id}
                        onClick={event => {
                          if (event.target instanceof Element && event.target.closest("button")) return;
                          event.currentTarget.querySelector("button")?.focus({ preventScroll: true });
                          void openDetail(t);
                        }}
                        className={t.direction === "INCOME" ? "finance-row-income" : "finance-row-expense"}
                      >
                        <td style={{ whiteSpace: "nowrap" }}>
                          <time dateTime={t.date}>{t.date.split("-").reverse().join("/")}</time>
                        </td>
                        <td>
                          <strong>{t.categoryName || "Lançamento"}</strong>
                          <div className="muted">
                            {t.personName ||
                              t.beneficiaryName ||
                              t.description ||
                              (t.direction === "INCOME" ? "Coletivo" : "Não informado")}
                          </div>
                        </td>
                        <td><FinanceTransactionPayment item={t} catalogs={catalogs} /></td>
                        <td>
                          {t.departmentName}
                          {t.classificationName && (
                            <div className="muted finance-classification">
                              {t.classificationName}
                            </div>
                          )}
                        </td>
                        <td className="money"><FinanceTransactionAmount item={t} /></td>
                        <td>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={`Detalhes ${t.categoryName} ${t.personName || t.beneficiaryName || ""}`}
                            className="finance-icon-button"
                            onClick={() => openDetail(t)}
                          >
                            <Eye size={15} />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </>
            )}
          </div>
        </div>
        <div className="row spread finance-pagination">
          <span className="muted" role="status" aria-atomic="true">
            {paginating ? `Carregando página ${request.page}…` : (
              <>Página {result.page} de {result.pageCount}<span className="finance-desktop-only"> · até 20 por página</span></>
            )}
          </span>
          <div className="row finance-pagination-buttons">
            <Button
              variant="outline"
              size="sm"
              disabled={isPending || result.page <= 1}
              onClick={() => paginate(result.page - 1)}
              aria-label="Página anterior"
            >
              <ChevronLeft size={16} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isPending || result.page >= result.pageCount}
              onClick={() => paginate(result.page + 1)}
              aria-label="Próxima página"
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      </section>
      {selectedTransaction && (
        <FinanceTransactionDetails
          canIssueReceipts={canIssueReceipts}
          summary={selectedTransaction}
          transaction={detail}
          loadError={error}
          onRetry={preview ? () => openDetail(preview) : undefined}
          catalogs={catalogs}
          unit={unit}
          month={month}
          onClose={closeDetail}
          actions={detail ? detailActions?.(detail) : undefined}
        />
      )}
    </div>
  );
}

function filterCountLabel(count: number) {
  return count === 1 ? "1 filtro ativo" : `${count} filtros ativos`;
}

function TransactionSearch({ initialValue, busy, onClear }: {
  initialValue: string;
  busy: boolean;
  onClear: () => void;
}) {
  const [draft, setDraft] = useState({ applied: initialValue, text: initialValue, editedWhileBusy: false });
  if (draft.applied !== initialValue) {
    setDraft({
      applied: initialValue,
      text: draft.editedWhileBusy ? draft.text : initialValue,
      editedWhileBusy: false,
    });
  }
  const input = useRef<HTMLInputElement>(null);
  return <span className="finance-search-input">
    <input ref={input} aria-label="Buscar" name="search" value={draft.text} onChange={event => setDraft({ applied: initialValue, text: event.target.value, editedWhileBusy: busy })} placeholder="Nome, descrição ou documento" maxLength={160} />
    {(draft.text || initialValue) && <button type="button" className="finance-clear-search" aria-label="Limpar busca" onClick={() => {
      setDraft({ applied: initialValue, text: "", editedWhileBusy: false });
      if (initialValue || busy) onClear();
      input.current?.focus();
    }}><X size={15} aria-hidden="true" /></button>}
    <button type="submit" className="finance-mobile-only finance-submit-search" aria-label="Buscar lançamentos" disabled={busy || !draft.text.trim()}>
      <Search size={18} aria-hidden="true" />
    </button>
  </span>;
}
