"use client";

import { useReportDownload } from "@/lib/use-report-download";
import type { RegionReportOptions } from "../types/region-report.types";

export function useRegionReport() {
  return useReportDownload<RegionReportOptions>({
    endpoint: "/api/organization/regions/reports",
    filenamePrefix: "relatorio-regionais",
    successMessage: "Relatório pronto. O download foi iniciado.",
  });
}
