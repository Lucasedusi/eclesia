"use client";

import { useMobileTransition } from "@/components/navigation/mobile-transition";
import { useSelectedLayoutSegment } from "next/navigation";
import { useEffect } from "react";
import { theme } from "@/styles/theme";

// Keep the active shell color mounted while individual screens stream.
export function BrowserTheme() {
  const group = useSelectedLayoutSegment();
  const transition = useMobileTransition();
  const destination = transition?.destination;
  const finishReturn = transition?.finishReturn;
  useEffect(() => {
    if (!destination && group !== "(authenticated)") finishReturn?.();
  }, [group, destination, finishReturn]);
  if (group !== "(authenticated)" && group !== "(finance)") return null;
  const finance = destination ? destination === "/financeiro" : group === "(finance)";
  if (finance) return <meta name="theme-color" content="#0B3D32" />;
  return <>
    <meta name="theme-color" media="(max-width: 1023px)" content={theme.colors.brand.primaryHover} />
    <meta name="theme-color" media="(min-width: 1024px)" content="#ffffff" />
  </>;
}
