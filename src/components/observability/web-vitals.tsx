"use client";

import { telemetryRoute } from "@/lib/performance/telemetry-route";
import { useReportWebVitals } from "next/web-vitals";

type ReportWebVitalsCallback = Parameters<typeof useReportWebVitals>[0];

let initialPathname: string | null = null;

const reportWebVitals: ReportWebVitalsCallback = (metric) => {
  const pathname = window.location.pathname;
  const route = telemetryRoute(pathname);
  if (!route) return;
  const entryKind = initialPathname === null
    ? "first-entry"
    : initialPathname === pathname
      ? "same-route"
      : "internal-navigation";
  initialPathname ??= pathname;

  const body = JSON.stringify({
    name: metric.name,
    value: metric.value,
    delta: metric.delta,
    rating: metric.rating,
    navigationType: metric.navigationType,
    route,
    entryKind,
  });

  void fetch("/api/telemetry/web-vitals", {
    method: "POST",
    body,
    headers: { "content-type": "application/json" },
    keepalive: true,
    referrerPolicy: "no-referrer",
    redirect: "error",
  }).catch(() => {});
};

export function WebVitals() {
  useReportWebVitals(reportWebVitals);
  return null;
}
