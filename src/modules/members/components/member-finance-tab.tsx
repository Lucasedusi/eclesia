"use client";

import { MemberTabSkeleton } from "./member-tab-skeleton";
import { ResultsSkeleton } from "@/components/ui/results-skeleton";
import { DateField } from "@/components/form/pickers/date-field";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleX,
  Download,
  Printer,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFinanceResume } from "@/modules/finance/hooks/use-finance-resume";
import { getMemberFinanceAction } from "../actions/member.actions";
import type { MemberFinancialPage } from "../types/member-finance.types";
import { memberFinanceFiltersSchema } from "../validations/member-finance.schemas";
import {
  financeDirectionLabel,
  financeStatusLabel,
  formatMemberMoney,
} from "../utils/member-finance-formatters";
import { formatDateOnly } from "../utils/member-formatters";
import * as S from "./member-details.styles";
import { MemberThermalStatementModal } from "./member-thermal-statement-modal";
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" });

export function MemberFinanceTab({
  active = true,
  memberId,
  canExport,
  mobile,
}: {
  active?: boolean;
  mobile: boolean;
  memberId: string;
  canExport: boolean;
}) {
  const [filters, setFilters] = useState({
      dateFrom: "",
      dateTo: "",
      categoryId: "",
    }),
    [applied, setApplied] = useState(filters),
    [thermalFilters, setThermalFilters] = useState<typeof filters | null>(null),
    [data, setData] = useState<MemberFinancialPage | null>(null),
    [categories, setCategories] = useState<MemberFinancialPage["categories"]>(
      [],
    ),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [downloadFormat, setDownloadFormat] = useState<"pdf" | "xlsx" | null>(null);
  const downloading = downloadFormat !== null;
  const request = useRef(0),
    downloadLock = useRef<AbortController | null>(null);
  useEffect(() => {
    const lock = downloadLock;
    return () => lock.current?.abort();
  }, [active, memberId]);
  async function load(page: number, next = applied) {
    const id = ++request.current;
    setLoading(true);
    setError("");
    try {
      const result = await getMemberFinanceAction(memberId, page, next, mobile);
      if (id !== request.current) return;
      if (result.success) {
        setData(result.data);
        setCategories(result.data.categories);
        setApplied(next);
      } else {
        setData(null);
        setError(result.message);
      }
    } catch {
      if (id === request.current) {
        setData(null);
        setError("Não foi possível carregar os lançamentos. Tente novamente.");
      }
    } finally {
      if (id === request.current) setLoading(false);
    }
  }
  useEffect(() => {
    let active = true;
    const counter = request;
    const id = ++counter.current;
    getMemberFinanceAction(memberId, 1, {}, mobile)
      .then((result) => {
        if (!active || id !== request.current) return;
        if (result.success) {
          setData(result.data);
          setCategories(result.data.categories);
        } else setError(result.message);
      })
      .catch(() => {
        if (active)
          setError(
            "Não foi possível carregar os lançamentos. Tente novamente.",
          );
      })
      .finally(() => {
        if (active && id === request.current) setLoading(false);
      });
    return () => {
      active = false;
      counter.current++;
    };
  }, [memberId, mobile]);
  useFinanceResume(
    () => { void load(data?.page ?? 1, applied); },
    () => loading || downloading || thermalFilters !== null,
    { active },
  );
  function filter(event: FormEvent) {
    event.preventDefault();
    if (loading || downloading) return;
    const parsed = memberFinanceFiltersSchema.safeParse(filters);
    if (!parsed.success) {
      setError(
        "Revise a categoria e as datas. A data inicial deve ser anterior ou igual à final.",
      );
      return;
    }
    void load(1, parsed.data);
  }
  async function download(format: "pdf" | "xlsx") {
    if (!active || downloadLock.current) return;
    const controller = new AbortController();
    downloadLock.current = controller;
    setDownloadFormat(format);
    setError("");
    try {
      const response = await fetch("/api/members/finance/reports", {
        method: "POST",
        signal: controller.signal,
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId, format, filters: applied }),
      });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.message || "Não foi possível exportar.");
      }
      const expected =
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      if (!response.headers.get("Content-Type")?.includes(expected))
        throw new Error("Entre novamente para exportar.");
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `financeiro-membro.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : "Não foi possível exportar.");
    } finally {
      downloadLock.current = null;
      setDownloadFormat(null);
    }
  }
  return (
    <S.Section>
      {thermalFilters && (
        <MemberThermalStatementModal
          memberId={memberId}
          filters={thermalFilters}
          onClose={() => setThermalFilters(null)}
        />
      )}
      <S.FinanceFilters onSubmit={filter}>
        <S.FormField>
          <span>Data inicial</span>
          <DateField
            label="Data inicial" hideLabel
            disabled={loading || downloading}
            value={filters.dateFrom}
            onChange={(value) =>
              setFilters({ ...filters, dateFrom: value })
            }
          />
        </S.FormField>
        <S.FormField>
          <span>Data final</span>
          <DateField
            label="Data final" hideLabel
            disabled={loading || downloading}
            value={filters.dateTo}
            onChange={(value) => setFilters({ ...filters, dateTo: value })}
          />
        </S.FormField>
        {!mobile && <S.FormField>
          <span>Categoria</span>
          <S.FinanceFilterSelect
            value={filters.categoryId}
            disabled={loading || downloading}
            onChange={(e) =>
              setFilters({ ...filters, categoryId: e.target.value })
            }
          >
            <option value="">Todas as categorias</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </S.FinanceFilterSelect>
        </S.FormField>}
        <S.FormActions>
          <Button type="submit" aria-label="Aplicar filtros" title="Aplicar filtros" disabled={loading || downloading}>
            {mobile ? <Search size={19} aria-hidden="true" /> : "Aplicar filtros"}
          </Button>
        </S.FormActions>
      </S.FinanceFilters>
      {error && (
        <S.Error role="alert">
          {error}
          {!data && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void load(1)}
              disabled={loading}
            >
              Tentar novamente
            </Button>
          )}
        </S.Error>
      )}
      {loading ? (
        mobile ? <MemberTabSkeleton section="finance" /> : <ResultsSkeleton label="Carregando financeiro" columns={4} />
      ) : (
        data && (
          <>
            <S.TabHeader>
              <p role="status" aria-atomic="true">
                {downloadFormat
                  ? (downloadFormat === "pdf" ? "Preparando o PDF…" : "Preparando a planilha…")
                  : data.period} · {data.total} {mobile ? (data.total === 1 ? "entrada" : "entradas") : "lançamento(s)"}
                {data.category && ` · Categoria: ${data.category}`}
              </p>
              {!mobile && canExport && (
                <S.ExportActions>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={downloading}
                    loading={downloadFormat === "pdf"}
                    aria-busy={downloadFormat === "pdf"}
                    onClick={() => void download("pdf")}
                  >
                    {downloadFormat !== "pdf" && <Download size={14} />}
                    PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={downloading}
                    loading={downloadFormat === "xlsx"}
                    aria-busy={downloadFormat === "xlsx"}
                    onClick={() => void download("xlsx")}
                  >
                    {downloadFormat !== "xlsx" && <Download size={14} />}
                    Excel
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={downloading}
                    onClick={() => setThermalFilters({ ...applied })}
                  >
                    <Printer size={14} />
                    Imprimir extrato
                  </Button>
                </S.ExportActions>
              )}
            </S.TabHeader>
            <S.FinanceSummary aria-label="Resumo financeiro do membro">
              {(
                [
                  {
                    label: "Entradas",
                    cents: data.summary.incomeCents,
                    icon: ArrowDownLeft,
                    tone: "success",
                  },
                  {
                    label: "Saídas",
                    cents: data.summary.expenseCents,
                    icon: ArrowUpRight,
                    tone: "danger",
                  },
                  {
                    label: "Cancelados",
                    cents: data.summary.cancelledCents,
                    icon: CircleX,
                    tone: "neutral",
                  },
                ] as const
              ).filter(item => !mobile || item.label === "Entradas").map(({ label, cents, icon: Icon, tone }) => (
                <S.FinanceSummaryCard key={label} $tone={tone}>
                  <span>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <small>{label}</small>
                    <strong>{formatMemberMoney(cents / 100)}</strong>
                  </div>
                </S.FinanceSummaryCard>
              ))}
            </S.FinanceSummary>
            {!data.items.length ? (
              <S.Empty>{mobile ? "Nenhuma entrada encontrada para o período." : "Nenhum lançamento encontrado para o período."}</S.Empty>
            ) : mobile ? (
              <S.IncomeCards aria-label="Entradas do membro">
                {data.items.map(item => (
                  <li key={item.id}>
                    <strong>{item.category}</strong>
                    <strong className="amount">{formatMemberMoney(item.amount)}</strong>
                    <span>{item.paymentMethod || "Não informado"}{item.status !== "CONFIRMED" && ` · ${financeStatusLabel(item.status)}`}</span>
                    <time dateTime={item.transactionDate}>{shortDate.format(new Date(`${item.transactionDate}T12:00:00Z`))}</time>
                  </li>
                ))}
              </S.IncomeCards>
            ) : (
              <S.SimpleTable>
                <table>
                  <thead>
                    <tr>
                      {[
                        "Data",
                        "Tipo",
                        "Categoria",
                        "Descrição",
                        "Pagamento",
                        "Valor",
                        "Situação",
                      ].map((label) => (
                        <th key={label}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <td>{formatDateOnly(item.transactionDate)}</td>
                        <td>
                          <S.FinanceBadge
                            variant={
                              item.transactionType === "INCOME"
                                ? "success"
                                : item.transactionType === "EXPENSE"
                                  ? "danger"
                                  : "neutral"
                            }
                          >
                            {financeDirectionLabel(item.transactionType)}
                          </S.FinanceBadge>
                        </td>
                        <td>{item.category}</td>
                        <td>
                          {item.description || item.transactionNumber || "—"}
                        </td>
                        <td>{item.paymentMethod || "Não informado"}</td>
                        <td>{formatMemberMoney(item.amount)}</td>
                        <td>
                          <S.FinanceBadge
                            variant={
                              item.status === "CONFIRMED"
                                ? "success"
                                : item.status === "CANCELLED"
                                  ? "danger"
                                  : item.status === "PENDING"
                                    ? "warning"
                                    : "neutral"
                            }
                          >
                            {financeStatusLabel(item.status)}
                          </S.FinanceBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </S.SimpleTable>
            )}
            {data.pageCount > 1 && (
              <S.Pager>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.page <= 1 || downloading}
                  onClick={() => void load(data.page - 1)}
                >
                  Anterior
                </Button>
                <span>
                  {data.page} de {data.pageCount}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.page >= data.pageCount || downloading}
                  onClick={() => void load(data.page + 1)}
                >
                  Próxima
                </Button>
              </S.Pager>
            )}
          </>
        )
      )}
    </S.Section>
  );
}
