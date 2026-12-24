export type ResumeReason = "passive" | "forced";
export type FinanceListRead = { scopeKey: string; readId: string };

// Only a focus/visibility return can reuse a successful read. No timer renews it.
export function shouldResume(reason: ResumeReason, lastSuccessMs: number | null, nowMs: number): boolean {
  if (reason === "forced" || lastSuccessMs === null) return true;
  const age = nowMs - lastSuccessMs;
  return !Number.isFinite(age) || age < 0 || age >= 30_000;
}
