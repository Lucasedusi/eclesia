"use client";

import { useSelectedLayoutSegment } from "next/navigation";

// The root layout owns the tag so cached pages cannot retain it after leaving Finance.
export function FinanceBrowserTheme() {
  const group = useSelectedLayoutSegment();
  return group === "(finance)" ? <meta name="theme-color" content="#0B3D32" /> : null;
}
