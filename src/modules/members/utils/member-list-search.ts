export const MEMBER_SEARCH_MIN_LENGTH = 2;

export function normalizeMemberSearch(value: string) {
  // PostgREST interprets * as a wildcard even inside a quoted ILIKE pattern.
  const term = value.slice(0, 80).replaceAll("*", "").trim();
  return term.length >= MEMBER_SEARCH_MIN_LENGTH ? term : "";
}
