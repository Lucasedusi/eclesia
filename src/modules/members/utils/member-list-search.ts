import type { MemberListParams } from "../types/member.types";

export const MEMBER_SEARCH_MIN_LENGTH = 2;

export function normalizeMemberSearch(value: string) {
  // PostgREST interprets * as a wildcard even inside a quoted ILIKE pattern.
  const term = value.slice(0, 80).replaceAll("*", "").trim();
  return term.length >= MEMBER_SEARCH_MIN_LENGTH ? term : "";
}

export function sameMemberListFilters(a: MemberListParams, b: MemberListParams) {
  return a.search === b.search && a.status === b.status && a.archived === b.archived
    && a.congregationId === b.congregationId && a.regionId === b.regionId
    && a.roleId === b.roleId && a.memberType === b.memberType && a.importBatchId === b.importBatchId;
}

export function sameMemberListPage(a: MemberListParams, b: MemberListParams) {
  return a.page === b.page && a.pageSize === b.pageSize && a.sort === b.sort && sameMemberListFilters(a, b);
}
