"use client";

import { useReportDownload } from "@/lib/use-report-download";
import type { CongregationReportOptions } from "../types/congregation-report.types";

export function useCongregationReport() {
  return useReportDownload<CongregationReportOptions>({
    endpoint: "/api/organization/congregations/reports",
    filenamePrefix: "relatorio-congregacoes",
    successMessage: "Relatório pronto. O download foi iniciado.",
  });
}
