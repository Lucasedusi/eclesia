"use client";

import { useSelectedLayoutSegment } from "next/navigation";

// The root layout owns the tag so cached pages cannot retain it after leaving Finance.
export function BrowserTheme() {
  const group = useSelectedLayoutSegment();
  return <meta name="theme-color" content={group === "(finance)" ? "#0B3D32" : "#ffffff"} />;
}
