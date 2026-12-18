export type MemberCounts = Record<string, number>;

export function rankByMembers<T extends { id: string; name: string }>(rows: T[], counts: MemberCounts) {
  return rows.map(row => {
    const memberCount = counts[row.id];
    if (!Number.isSafeInteger(memberCount) || memberCount < 0) throw new Error("INCOMPLETE_RANKING");
    return { ...row, memberCount };
  }).sort((a, b) => b.memberCount - a.memberCount ||
    a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));
}
