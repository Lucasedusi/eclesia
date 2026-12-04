import type { ChangeEventHandler, KeyboardEventHandler } from "react";
import { Loader2, Search, X } from "lucide-react";
import { MEMBER_SEARCH_MIN_LENGTH, normalizeMemberSearch } from "../utils/member-list-search";
import * as S from "./members.styles";

export function MemberIdentity({ name, code }: { name: string; code: string | null }) {
  const initials = name.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <S.Person>
    <span aria-hidden="true">{initials}</span>
    <div><strong>{name}</strong><small>{code || "Sem código"}</small></div>
  </S.Person>;
}

type SearchProps = {
  label: string;
  placeholder: string;
  value: string;
  pending: boolean;
  maxLength?: number;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  onSubmit?: () => void;
  appliedSearch?: string;
  onClear: () => void;
};

export function MemberSearchField({ label, placeholder, value, pending, maxLength, onChange, onKeyDown, onClear, onSubmit, appliedSearch }: SearchProps) {
  const length = value.trim().length;
  const minimum = onSubmit ? MEMBER_SEARCH_MIN_LENGTH : 3;
  const valid = onSubmit ? Boolean(normalizeMemberSearch(value)) : length >= minimum;
  const short = length > 0 && !valid;
  const searching = pending && valid;
  const showClear = Boolean(value || appliedSearch);
  return <S.SearchField>
    <S.Search as={onSubmit ? "form" : "label"} role={onSubmit ? "search" : undefined}
      onSubmit={onSubmit && (event => {
        event.preventDefault();
        if (valid) onSubmit();
        event.currentTarget.querySelector("input")?.focus();
      })}>
      {!onSubmit && <Search aria-hidden="true" />}
      <S.Control type="text" aria-label={label} placeholder={placeholder} value={value} maxLength={maxLength}
        enterKeyHint={onSubmit ? "search" : undefined} $withInlineStatus={short || searching} $withClear={showClear}
        onChange={onChange} onKeyDown={onKeyDown} />
      {short && <S.SearchInlineStatus role="status">Mínimo de {minimum} caracteres</S.SearchInlineStatus>}
      {searching && <S.SearchInlineStatus role="status"><Loader2 aria-hidden="true" /><span>Buscando...</span></S.SearchInlineStatus>}
      {showClear && <S.ClearSearchButton type="button" onClick={event => { onClear(); event.currentTarget.form?.querySelector("input")?.focus(); }}
        title="Limpar pesquisa" aria-label="Limpar pesquisa"><X aria-hidden /></S.ClearSearchButton>}
      {onSubmit && <S.SubmitSearchButton type="submit" aria-label="Buscar membros" title="Buscar membros" disabled={!valid}>
        <Search aria-hidden />
      </S.SubmitSearchButton>}
    </S.Search>
  </S.SearchField>;
}
