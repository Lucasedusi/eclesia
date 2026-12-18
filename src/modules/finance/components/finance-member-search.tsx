"use client";
import { useEffect, useLayoutEffect, useId, useRef, useState } from "react";
import { Church, Search, UserCheck, QrCode, Loader2 } from "lucide-react";
import { FieldPopup } from "@/components/form/pickers/field-popup";
import { Button } from "@/components/ui/button";
import type { ContributorOption, ContributorSearch, FinanceCongregationOption } from "../types/finance-contributor.types";
import { searchFinanceCongregationsAction, searchFinanceContributorsAction } from "../actions/finance-contributor.actions";
import { FinanceCredentialReader } from "./finance-credential-reader";
import { FinanceSkeletonRows } from "./finance-skeleton";
import { FinanceSelect } from "./finance-select";
import { useFinanceNavigation } from "./finance-shell";

const labels = {
  NAME: "Nome para busca",
  MEMBER_CODE: "Matrícula",
  CPF: "CPF",
  CREDENTIAL: "Conteúdo do QR da credencial",
};

export function memberDescription(person: ContributorOption) {
  return [person.congregationName, person.memberCode || "Sem matrícula"].join(" · ");
}

type SearchOption = ContributorOption | FinanceCongregationOption;
type SearchProps = {
  unit: string;
  guided?: boolean;
  desktopEntry?: boolean;
} & (
  | { congregation: true; onSelect: (option: FinanceCongregationOption) => void }
  | { congregation?: false; allowCredential: boolean; onSelect: (person: ContributorOption) => void }
);

export function FinanceContributorSearch(props: SearchProps) {
  const { unit, guided = false, desktopEntry = false, congregation } = props;
  const allowCredential = !congregation && props.allowCredential;
  const Icon = congregation ? Church : UserCheck;
  const searchLabel = congregation ? "Buscar congregação" : "Buscar pessoa";
  const { memberUnits } = useFinanceNavigation();
  const [kind, setKind] = useState<ContributorSearch["kind"]>("NAME");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [matches, setMatches] = useState<{ items: SearchOption[]; hasMore: boolean } | null>(null);
  const [camera, setCamera] = useState(false);
  const [phase, setPhase] = useState<"idle" | "waiting" | "searching">("idle");
  const busy = phase === "searching";
  const showSkeleton = (guided || desktopEntry) && phase !== "idle";
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const searchRow = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(-1);
  const expanded = desktopEntry && Boolean(showSkeleton || matches || error);
  const id = useId();
  const sequence = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    ++sequence.current;
    window.clearTimeout(timer.current);
  }, []);

  useLayoutEffect(() => {
    if (desktopEntry || (!matches && !showSkeleton) || !window.matchMedia("(max-width: 760px)").matches) return;
    const field = input.current;
    const body = field?.closest<HTMLElement>("[data-entry-scroll], [data-modal-body]");
    const list = results.current;
    if (!field || !list || !body || !list.parentElement?.contains(document.activeElement)) return;
    if (field.closest("[data-entry-searching]")) return;
    // Leave room for the first options above the action bar without
    // changing the user's focus or reopening the software keyboard.
    const top = field.getBoundingClientRect().top - body.getBoundingClientRect().top;
    if (top > 44) body.scrollTop += top - 34;
  }, [desktopEntry, matches, showSkeleton]);

  useLayoutEffect(() => {
    if (desktopEntry && active >= 0) {
      results.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    }
  }, [active, desktopEntry]);

  function reset() {
    setActive(-1);
    ++sequence.current;
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setPhase("idle");
    setMatches(null);
    setError("");
    setPage(1);
  }

  async function search(value = query, nextPage = 1, memberUnit = filter, credential = false) {
    // Every edit clears the results. Reuse a visible result if the explicit search
    // lands right after the automatic one, keeping retries available after errors.
    if (congregation && value === query && (matches || busy)) {
      input.current?.focus({ preventScroll: true });
      return;
    }
    reset();
    if (congregation && value.trim().length < 2) return;
    if (desktopEntry) input.current?.focus({ preventScroll: true });
    const request = sequence.current;
    setPhase("searching");
    setPage(nextPage);
    try {
      if (congregation) {
        const result = await searchFinanceCongregationsAction(unit, value);
        if (request !== sequence.current) return;
        if (result.ok) setMatches({ items: result.data, hasMore: false });
        else setError(result.message);
        return;
      }
      const result = await searchFinanceContributorsAction(unit, {
        kind: credential ? "CREDENTIAL" : kind,
        value,
        page: nextPage,
        memberUnitId: memberUnit || undefined,
      });
      if (request !== sequence.current) return;
      if (result.ok) setMatches(result.data);
      else setError(result.message);
    } catch {
      if (request === sequence.current) setError("Não foi possível concluir a busca.");
    } finally {
      if (request === sequence.current) setPhase("idle");
    }
  }

  function choose(option: SearchOption) {
    reset();
    if (props.congregation) props.onSelect(option);
    else if ("congregationName" in option) props.onSelect(option);
  }

  function focusResult(index: number) {
    const buttons = results.current?.querySelectorAll<HTMLButtonElement>("[data-member-option]");
    if (!buttons?.length) return;
    if (index < 0) input.current?.focus();
    else buttons[Math.min(index, buttons.length - 1)].focus();
  }

  const congregationFilter = !congregation && memberUnits && kind === "NAME" && (
    <FinanceSelect desktopEntry={desktopEntry} guided={guided} alwaysSearch label="Congregação do membro" value={filter} onChange={(e) => {
      const next = e.target.value;
      reset();
      setFilter(next);
      if (query.trim().length >= 3) void search(query, 1, next);
    }}>
      <option value="">Todas as congregações</option>
      {memberUnits.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </FinanceSelect>
  );

  const resultList = (
    <div ref={results} id={desktopEntry ? undefined : id + "-results"} aria-busy={busy || showSkeleton} tabIndex={-1} className="finance-member-results">
      <span className="muted" role="status">
        {busy || showSkeleton ? "Buscando…" : matches && (matches.items.length
          ? congregation && matches.items.length === 20
            ? "Exibindo 20 resultados. Digite mais letras para refinar."
            : `${congregation ? "" : "Página " + page + " · "}${matches.items.length} ${matches.items.length === 1 ? "resultado" : "resultados"}`
          : congregation ? "Nenhuma congregação encontrada." : "Nenhuma pessoa encontrada. Confira os dados da busca.")}
      </span>
      {showSkeleton && <FinanceSkeletonRows count={2} overlay />}
      {error && <p role="alert">{error}</p>}
      {desktopEntry ? (
        <div role="listbox" aria-label={congregation ? "Resultados da busca de congregações" : "Resultados da busca de membros"} id={id + "-results"}>
          {matches?.items.map((person, index) => (
            <div key={person.id} data-member-option role="option" id={id + "-option-" + index}
              aria-selected={index === active}
              onMouseDown={event => event.preventDefault()} onClick={() => choose(person)}>
              <span>{person.name}{"congregationName" in person && <small>{memberDescription(person)}</small>}</span>
              <Icon size={17} aria-hidden="true" />
            </div>
          ))}
        </div>
      ) : matches?.items.map((person, index) => (
        <Button key={person.id} data-member-option variant="outline" fullWidth
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              focusResult(index + (event.key === "ArrowDown" ? 1 : -1));
            }
          }}
          onClick={() => choose(person)}>
          <span>{person.name}{"congregationName" in person && <small>{memberDescription(person)}</small>}</span>
          <Icon size={17} aria-hidden="true" />
        </Button>
      ))}
      {matches && (matches.hasMore || page > 1) && (
        <div className="row spread">
          {[-1, 1].map(delta => (
            <Button key={delta} variant="outline" size="sm"
              aria-keyshortcuts={desktopEntry ? (delta < 0 ? "PageUp" : "PageDown") : undefined}
              disabled={delta < 0 ? page === 1 : !matches.hasMore}
              onClick={() => {
                if (!desktopEntry) {
                  const target = window.matchMedia("(max-width: 760px)").matches ? results : input;
                  target.current?.focus({ preventScroll: true });
                }
                void search(query, page + delta);
              }}>{delta < 0 ? "Anterior" : "Próxima"}</Button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="stack finance-member-search"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !camera && (timer.current !== undefined || busy || matches || error)) {
          event.preventDefault();
          event.stopPropagation();
          reset();
          input.current?.focus();
        }
      }}>
      {desktopEntry && congregationFilter}
      <div className={congregation ? "finance-congregation-search" : "finance-person-search"} ref={searchRow}>
        {!congregation && <FinanceSelect desktopEntry={desktopEntry} guided={guided} label="Buscar por" value={kind} onChange={(e) => {
          reset();
          setKind(e.target.value as typeof kind);
          setQuery("");
          setFilter("");
        }}>
          <option value="NAME">Nome</option>
          <option value="CPF">CPF</option>
          <option value="MEMBER_CODE">Matrícula</option>
          {allowCredential && <option value="CREDENTIAL">QR da credencial</option>}
        </FinanceSelect>}
        {guided && congregationFilter}
        <div className="finance-person-query">
          <label htmlFor={id}>{congregation ? "Nome da congregação" : labels[kind]}</label>
          <div className="finance-search-controls">
            <div className="finance-search-input">
              <input ref={input} id={id} data-person-search autoComplete="off"
                role={desktopEntry ? "combobox" : undefined}
                aria-autocomplete={desktopEntry ? "list" : undefined}
                aria-expanded={desktopEntry ? expanded : undefined}
                aria-controls={!desktopEntry || expanded ? id + "-results" : undefined}
                aria-activedescendant={desktopEntry && active >= 0 ? id + "-option-" + active : undefined}
                enterKeyHint="search"
                inputMode={kind === "CPF" ? "numeric" : "text"}
                placeholder={congregation ? "Digite pelo menos 2 caracteres" : kind === "NAME" ? "Nome ou partes do nome" : undefined}
                maxLength={{ NAME: 160, MEMBER_CODE: 80, CREDENTIAL: 2048, CPF: 14 }[kind]}
                value={query} onChange={(e) => {
                  const next = e.target.value;
                  reset();
                  setQuery(next);
                  if (kind === "NAME" && next.trim().replace(/\s+/g, " ").length >= 3) {
                    // Show feedback during the debounce without disabling an explicit search.
                    if (guided || desktopEntry) setPhase("waiting");
                    timer.current = window.setTimeout(() => void search(next), 300);
                  }
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (desktopEntry && matches && (event.key === "PageDown" || event.key === "PageUp")) {
                    event.preventDefault();
                    const forward = event.key === "PageDown";
                    if (!event.repeat && (forward ? matches.hasMore : page > 1)) {
                      void search(query, page + (forward ? 1 : -1));
                    }
                  } else if (desktopEntry && matches?.items.length &&
                      (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                    event.preventDefault();
                    const last = matches.items.length - 1;
                    setActive(event.key === "ArrowDown" ? Math.min(active + 1, last) :
                      active < 0 ? last : Math.max(-1, active - 1));
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
                    if (desktopEntry && matches?.items[active]) choose(matches.items[active]);
                    else if (!busy) void search();
                  } else if (event.key === "ArrowDown" && matches?.items.length) {
                    event.preventDefault();
                    focusResult(0);
                  }
                }}
              />
              <button type="button" aria-label={searchLabel} title={searchLabel}
                onMouseDown={congregation && desktopEntry ? event => event.preventDefault() : undefined}
                disabled={busy || (congregation && query.trim().length < 2)} aria-busy={busy} onClick={() => void search()}>
                {busy ? <Loader2 size={18} className="finance-spin" /> : <Search size={18} />}
              </button>
            </div>
            {allowCredential && <Button variant="outline" className="finance-icon-button"
              aria-label="Ler credencial com a câmera" title="Ler credencial com a câmera"
              onClick={() => { reset(); setCamera(true); }}>
              <QrCode size={20} />
            </Button>}
          </div>
        </div>
      </div>
      {!guided && !desktopEntry && congregationFilter}
      {desktopEntry ? expanded && (
        <FieldPopup anchor={congregation ? searchRow : input} alignTo={searchRow} boundary="[data-entry-scroll]"
          focusOnOpen={false} onDismiss={reset}>
          {resultList}
        </FieldPopup>
      ) : resultList}
      {allowCredential && camera && (
        <FinanceCredentialReader onClose={() => setCamera(false)}
          onRead={(raw) => { setCamera(false); void search(raw, 1, "", true); }} />
      )}
    </div>
  );
}
