import type { ChurchDocumentIdentity } from "@/lib/pdf/church-document";
import type { CongregationReportFields } from "../validations/congregation-report.schemas";
export type { CongregationReportOptions, CongregationReportFields } from "../validations/congregation-report.schemas";

export type CongregationReportAddress = { street: string; complement: string; district: string; city: string; state: string; zipCode: string; full: string };
export type ReportCongregation = {
  memberCount?: number;
  id: string; name: string; regionName: string; pastorName: string;
  spouseName?: string; contactPhone?: string; address?: CongregationReportAddress;
  energy?: string; water?: string;
  whatsapp?: string; notes?: string;
};
export type CongregationReportDocument = {
  ranked?: boolean;
  kind: "simplified" | "individual"; issuedAt: string; church: ChurchDocumentIdentity & { pdfLogoPng?: Uint8Array };
  scopeLabel: string; filters: string[]; fields: CongregationReportFields;
  congregations: ReportCongregation[];
};
export class CongregationReportError extends Error {
  constructor(readonly code: "CONGREGATION_REPORT_PERMISSION_DENIED" | "CONGREGATION_REPORT_NOT_FOUND" | "CONGREGATION_REPORT_LOAD_FAILED" | "CONGREGATION_REPORT_TOO_LARGE" | "CONGREGATION_REPORT_AUDIT_FAILED") {
    super(code); this.name = "CongregationReportError";
  }
}
