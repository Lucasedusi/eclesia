import type { BirthdayFilters } from "../validations/member-birthdays";

export const birthdayListResetEvent = "eklesias:reset-birthday-list";

export function birthdaySearch(value: string) {
  const term = value.trim();
  return term.length >= 3 ? term : "";
}

export const birthdayMonths = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export function birthdayHref(filters: BirthdayFilters, page = 1) {
  const query = new URLSearchParams();
  if (filters.period !== "today") query.set("period", filters.period);
  if (filters.period === "month" && filters.month) query.set("month", String(filters.month));
  if (filters.search) query.set("search", filters.search);
  if (filters.regionId) query.set("regionId", filters.regionId);
  if (filters.congregationId) query.set("congregationId", filters.congregationId);
  if (page > 1) query.set("page", String(page));
  return `/membros/aniversariantes${query.size ? `?${query}` : ""}`;
}
