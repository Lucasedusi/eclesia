"use client";

import { MemberBirthdayResultsSkeleton } from "@/components/ui/administrative-skeleton";
import { type ReactNode, Suspense, use, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ButtonRoot } from "@/components/ui/button.styles";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, FileDown, Loader2, RotateCcw } from "lucide-react";
import type { BirthdayCongregation } from "../services/member-birthdays.service";
import { useMemberReport } from "../hooks/use-member-report";
import { birthdayHref, birthdayListResetEvent, birthdayMonths, birthdaySearch } from "../utils/birthday-filters";
import type { BirthdayFilters } from "../validations/member-birthdays";
import { MemberSearchField } from "./member-list-fields";
import * as B from "./birthdays.styles";
import * as S from "./members.styles";

type Props = {
  filters: BirthdayFilters; month: number; label: string; total: number; page: number; pages: number; columns: number; canExport: boolean;
  congregations: Promise<BirthdayCongregation[] | null> | null;
  children: ReactNode;
};
const periods = [["today", "Dia"], ["week", "Semana"], ["month", "Mês"]] as const;

function BirthdayPageLink({ href, navigate, children }: { href?: string; navigate: (href: string) => void; children: ReactNode }) {
  if (!href) return <Button variant="secondary" size="sm" disabled>{children}</Button>;
  return <ButtonRoot as={Link} href={href} scroll={false}
    onNavigate={(event) => { event.preventDefault(); navigate(href); }}
    $variant="secondary" $size="sm" $fullWidth={false}>{children}</ButtonRoot>;
}

function UnavailableOptions({ label }: { label: string }) {
  return <>
    <S.Select disabled aria-label="Regional"><option>{label}</option></S.Select>
    <S.Select disabled aria-label="Congregação"><option>{label}</option></S.Select>
  </>;
}

function OrganizationFilters({ options, selected, apply }: {
  options: NonNullable<Props["congregations"]>;
  selected: BirthdayFilters;
  apply: (changes: Partial<BirthdayFilters>) => void;
}) {
  const congregations = use(options);
  if (!congregations) return <UnavailableOptions label="Opções indisponíveis" />;
  const regions = [...new Map(congregations.flatMap(({ regions }) => regions ? [[regions.id, regions] as const] : [])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return <>
    {regions.length > 0 && <S.Select aria-label="Regional" value={selected.regionId}
      onChange={(event) => apply({ regionId: event.target.value, congregationId: "" })}>
      <option value="">Todas as Regionais</option>
      {regions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </S.Select>}
    {congregations.length > 0 && <S.Select aria-label="Congregação" value={selected.congregationId}
      onChange={(event) => apply({ congregationId: event.target.value })}>
      <option value="">Todas as Congregações</option>
      {congregations.filter((item) => !selected.regionId || item.regions?.id === selected.regionId)
        .map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </S.Select>}
  </>;
}

export function BirthdayControls({ filters, month, label, total, page, pages, columns, canExport, congregations, children }: Props) {
  const { busy, download, feedback, setFeedback } = useMemberReport();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [searchPending, startSearchTransition] = useTransition();
  const [selected, setSelected] = useOptimistic(filters);
  const [draft, setDraft] = useState<string | null>(null);
  const input = draft ?? filters.search;
  // Once the server confirms this exact edit, follow the URL again. A later edit
  // must survive an earlier response, including a partially typed search.
  if (draft === filters.search && !pending && !searchPending) setDraft(null);
  const results = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelTimer() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  useEffect(() => {
    function discardDraft() {
      cancelTimer();
      setDraft(null);
    }
    window.addEventListener("popstate", discardDraft);
    window.addEventListener(birthdayListResetEvent, discardDraft);
    return () => {
      discardDraft();
      window.removeEventListener("popstate", discardDraft);
      window.removeEventListener(birthdayListResetEvent, discardDraft);
    };
  }, []);

  function apply(changes: Partial<BirthdayFilters>, transition = startTransition) {
    cancelTimer();
    const next = { ...selected, search: birthdaySearch(input), ...changes };
    if (next.period !== "month") delete next.month;
    setFeedback(null);
    transition(() => {
      setSelected(next);
      router.replace(birthdayHref(next), { scroll: false });
    });
  }

  function navigatePage(href: string) {
    if (window.matchMedia("(max-width: 850px)").matches) {
      results.current?.focus({ preventScroll: true });
      results.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    startTransition(() => router.push(href, { scroll: false }));
  }

  function search(value: string) {
    cancelTimer();
    setDraft(value);
    const term = birthdaySearch(value);
    if (term === selected.search) return;
    if (!term) apply({ search: "" }, startSearchTransition);
    else timer.current = setTimeout(() => apply({ search: term }, startSearchTransition), 400);
  }

  const showMonth = selected.period === "month";
  const searching = searchPending || birthdaySearch(input) !== filters.search;
  const updating = pending || searching;
  const hasFilters = Boolean(input || selected.regionId || selected.congregationId || selected.period !== "today");

  return <>
    <B.Header>
      <div>
        <h2>Aniversariantes</h2>
        <p role="status">{updating ? "Atualizando aniversariantes…" : `${label} · ${total} ${total === 1 ? "aniversariante" : "aniversariantes"}`}</p>
      </div>
      <B.PeriodActions>
        <B.PeriodTabs aria-label="Período dos aniversários">
          {periods.map(([period, name]) => <B.PeriodTab key={period} $active={selected.period === period}
            href={birthdayHref({ ...selected, period, search: birthdaySearch(input) })} scroll={false} prefetch={false}
            aria-current={selected.period === period ? "page" : undefined}
            onNavigate={(event) => { event.preventDefault(); if (period !== selected.period || page > 1) apply({ period }); }}>
            {name}
          </B.PeriodTab>)}
        </B.PeriodTabs>
        {canExport && <B.ExportButton type="button" aria-label={busy ? "Gerando PDF…" : "Exportar PDF"} disabled={busy || updating || !total}
          onClick={() => void download({ kind: "birthdays", format: "pdf", filters })}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <FileDown aria-hidden />}
          <span><span className="export-verb">{busy ? "Gerando " : "Exportar "}</span>PDF{busy && "…"}</span>
        </B.ExportButton>}
      </B.PeriodActions>
    </B.Header>
    {feedback && <p role={feedback.error ? "alert" : "status"} className="px-[22px] py-2 text-sm">{feedback.message}</p>}
    <B.Filters>
      <MemberSearchField label="Pesquisar aniversariantes" placeholder="Nome ou matrícula" maxLength={80} value={input}
        pending={searching} onChange={(event) => search(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && birthdaySearch(input)) { event.preventDefault(); apply({}, startSearchTransition); }
        }}
        onClear={() => search("")} />
      {showMonth && <S.Select aria-label="Mês do aniversário" value={selected.month ?? month}
        onChange={(event) => apply({ month: Number(event.target.value) })}>
        {birthdayMonths.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
      </S.Select>}
      {congregations && <Suspense fallback={<UnavailableOptions label="Carregando opções…" />}>
        <OrganizationFilters options={congregations} selected={selected} apply={apply} />
      </Suspense>}
      <S.ResetFiltersButton type="button" title="Limpar filtros" aria-label="Limpar filtros de aniversariantes" disabled={!hasFilters}
        onClick={() => { setDraft(""); apply({ period: "today", search: "", regionId: "", congregationId: "" }); }}>
        <RotateCcw aria-hidden />
      </S.ResetFiltersButton>
    </B.Filters>
    <B.Results ref={results} tabIndex={-1} aria-busy={updating}>
      {pending ? <MemberBirthdayResultsSkeleton columns={columns} /> : <>
        {children}
        {total > 0 && <B.Pagination>
          <span>Página {page} de {pages} · {total} registro(s)</span>
          <nav aria-label="Paginação de aniversariantes" className="flex flex-wrap gap-2">
            <BirthdayPageLink navigate={navigatePage} href={!searching && page > 1 ? birthdayHref(filters, page - 1) : undefined}>
              <ArrowLeft size={14} /> Anterior
            </BirthdayPageLink>
            <BirthdayPageLink navigate={navigatePage} href={!searching && page < pages ? birthdayHref(filters, page + 1) : undefined}>
              Próxima <ArrowRight size={14} />
            </BirthdayPageLink>
          </nav>
        </B.Pagination>}
      </>}
    </B.Results>
  </>;
}
