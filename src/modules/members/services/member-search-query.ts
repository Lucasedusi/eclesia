import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { MEMBER_SEARCH_MIN_LENGTH, normalizeMemberSearch } from "../utils/member-list-search";

export function memberSearchQuery(
  client: Awaited<ReturnType<typeof createClient>>,
  churchId: string,
  search: string,
  canSearchCpf: boolean,
  columns: string,
  options?: { count?: "exact"; head?: boolean },
) {
  const term = normalizeMemberSearch(search);
  const digits = term.replace(/\D/g, "");
  // Do not search an unrelated identity when the user enters an alphanumeric code.
  const matchCpf = canSearchCpf && digits.length >= MEMBER_SEARCH_MIN_LENGTH
    && digits.length <= 11 && /^[0-9.\s-]+$/.test(term);
  const projection = matchCpf
    ? `${columns},cpf_match:member_sensitive_identity!member_sensitive_identity_member_id_fkey()`
    : columns;
  let query = client.from("members").select(projection, options).eq("church_id", churchId);
  if (!term) return query;

  // Escape the LIKE pattern first, then quote the value for PostgREST's OR syntax.
  const literal = term.replace(/[\\%_]/g, "\\$&");
  const pattern = `"%${literal.replace(/["\\]/g, "\\$&")}%"`;
  const matches = [`full_name.ilike.${pattern}`, `member_code.ilike.${pattern}`];
  if (matchCpf) {
    query = query.eq("cpf_match.church_id", churchId).is("cpf_match.deleted_at", null);
    query = digits.length === 11
      ? query.eq("cpf_match.cpf", digits)
      : query.ilike("cpf_match.cpf", `%${digits}%`);
    matches.push("cpf_match.not.is.null");
  }
  return query.or(matches.join(","));
}
