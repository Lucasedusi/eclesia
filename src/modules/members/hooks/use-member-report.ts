"use client";

import { useReportDownload } from "@/lib/use-report-download";
import type { MemberReportRequest } from "../validations/member-report.schemas";

export function useMemberReport() {
  return useReportDownload<MemberReportRequest>({
    endpoint: "/api/members/reports",
    filenamePrefix: "lista-membros",
    successMessage: "Listagem pronta. O download foi iniciado.",
  });
}
