import type { ChurchDocumentIdentity } from "@/lib/pdf/church-document";
import type { MEMBER_ROLE_REPORT_COLUMNS, MemberReportField, MemberReportFieldKey } from "../constants/member-report-fields";
import type { MemberReportOptions } from "../validations/member-report.schemas";
export type { MemberReportOptions } from "../validations/member-report.schemas";
export type MemberReportDocument = {
  kind: MemberReportOptions["kind"] | "birthdays"; issuedAt: string; church: ChurchDocumentIdentity & { pdfLogoPng?: Uint8Array }; scopeLabel: string; filters: string[];
  columns: MemberReportField[]; rows: { id: string; values: Partial<Record<MemberReportFieldKey, string>> }[];
};
export type MemberRoleReportDocument = Omit<MemberReportDocument, "kind" | "columns" | "rows"> & {
  kind: "roles";
  columns: typeof MEMBER_ROLE_REPORT_COLUMNS;
  memberCount: number;
  sections: {
    title: string;
    rows: { order: number | null; role: string; quantity: number; percentage: number }[];
  }[];
};
export type PrintableMemberReport = MemberReportDocument | MemberRoleReportDocument;
export class MemberReportError extends Error {
  constructor(public readonly code: "MEMBER_REPORT_PERMISSION_DENIED" | "MEMBER_REPORT_LOAD_FAILED" | "MEMBER_REPORT_TOO_LARGE" | "MEMBER_REPORT_AUDIT_FAILED") { super(code); this.name = "MemberReportError"; }
}
