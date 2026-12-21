export const MAX_DAILY_BODY = 128 * 1024;
export function statementReportFilename(month: string, revision: number) {
  return `demonstrativo-${month}-v${revision}.pdf`;
}
export function reportBodyLimit(input: unknown) {
  return input && typeof input === "object" &&
    "type" in input && input.type === "DAILY" &&
    "boxIds" in input && Array.isArray(input.boxIds)
    ? MAX_DAILY_BODY : 4096;
}
