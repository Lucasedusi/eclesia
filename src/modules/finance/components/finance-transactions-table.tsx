"use client";
import { useFinanceReview } from "../hooks/use-finance-resume";
import { useFinanceDesktop } from "../hooks/use-finance-desktop";
import { FinanceSelect } from "./finance-select";
import { MobileTransactionFilters, TransactionFilterFields } from "./finance-transaction-filters";
import { advancedValues, applyAdvanced, countAdvanced } from "../utils/finance-transaction-filters";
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
  const [mobileFilters, setMobileFilters] = useState(false);
  const desktop = useFinanceDesktop();
  const showInline = desktop && advanced && !mobileFilters;
  const [request, setRequest] = useState<{ direction: string; page: number | null; searched: boolean }>({
    direction: filters.direction, page: null, searched: Boolean(filters.search),
  });
  const activeDirection = filtering ? request.direction : filters.direction;
  const paginating = filtering && request.page !== null;
  const filterForm = useRef<HTMLFormElement>(null);
  useEffect(() => {
    for (const select of filterForm.current?.querySelectorAll("select[name]") ?? []) {
      if (select instanceof HTMLSelectElement && select.name !== "direction")
        select.value = String(filters[select.name as keyof FinanceFilters] ?? "");
    }
  }, [filters]);
  const values = advancedValues(filters);
  const advancedFilterCount = countAdvanced(values);
  const desktopFilterCount = advancedFilterCount + Number(filters.direction !== "ALL");
  const hasActiveFilters = desktopFilterCount > 0;
  function filter(data: FormData, page: number | null = null) {
    setRequest({ direction: String(data.get("direction") || "ALL"), page, searched: Boolean(data.get("search")) });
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
    {!mobileFilters && advancedFilterCount > 0 && (
      <Button className="finance-mobile-only finance-filter-reset" variant="ghost" size="sm" onClick={() => {
        const data = new FormData(filterForm.current!);
        applyAdvanced(data, advancedValues({}));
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
                searched={filtering ? request.searched : Boolean(filters.search)}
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
              aria-expanded={mobileFilters}
              aria-haspopup="dialog"
              disabled={isPending}
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true });
                setMobileFilters(true);
              }}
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
          <div id="finance-advanced-filters" hidden={!showInline}>
            {showInline ? <div className="grid finance-transaction-filter-grid">
              {filters.memberId && <input type="hidden" name="memberId" value={filters.memberId} />}
              <FinanceSelect label="Movimento" fieldClassName="finance-advanced-direction" name="direction" value={activeDirection} onChange={changeFilter}>
                <option value="ALL">Todos</option>
                <option value="INCOME">Entradas</option>
                <option value="EXPENSE">Saídas</option>
              </FinanceSelect>
              <TransactionFilterFields catalogs={catalogs} values={values} onChange={changeFilter} />
              {(!filters.search || hasActiveFilters) && resetButtons}
            </div> : <>
              {/* Keep quick searches and movement tabs scoped without mounting a second catalog. */}
              <input type="hidden" name="direction" value={activeDirection} />
              {Object.entries(values).map(([name, value]) => (
                <input type="hidden" key={name} name={name} value={value} />
              ))}
            </>}
          </div>
          {!showInline && hasActiveFilters && resetButtons}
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
      {mobileFilters && (
        <MobileTransactionFilters key={unit} catalogs={catalogs} values={values}
          onClose={() => setMobileFilters(false)}
          onApply={draft => {
            setMobileFilters(false);
            if (!filterForm.current) return;
            const data = new FormData(filterForm.current);
            applyAdvanced(data, draft);
            filter(data);
          }}
        />
      )}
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

function TransactionSearch({ initialValue, busy, searched, onClear }: {
  searched: boolean;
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
  function change(text: string) {
    const clear = !text.trim() && searched;
    setDraft({ applied: initialValue, text: clear ? "" : text, editedWhileBusy: busy && !clear });
    if (clear) onClear();
  }
  return <span className="finance-search-input">
    <input ref={input} aria-label="Buscar" name="search" value={draft.text} onChange={event => change(event.target.value)} placeholder="Nome, descrição ou documento" maxLength={160} />
    {(draft.text || initialValue) && <button type="button" className="finance-clear-search" aria-label="Limpar busca" onClick={() => {
      change("");
      input.current?.focus();
    }}><X size={15} aria-hidden="true" /></button>}
    <button type="submit" className="finance-mobile-only finance-submit-search" aria-label="Buscar lançamentos" disabled={busy || !draft.text.trim()}>
      <Search size={18} aria-hidden="true" />
    </button>
  </span>;
}
