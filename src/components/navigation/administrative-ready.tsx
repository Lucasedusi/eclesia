"use client";

import { useEffect } from "react";
import { markAdministrativeContent } from "@/lib/performance/administrative-navigation";
import type { AdministrativeScreen } from "@/lib/performance/administrative-routes";

export function AdministrativeReady({ screen, part = "content" }: {
  screen: AdministrativeScreen; part?: "content" | "birthdays";
}) {
  useEffect(() => markAdministrativeContent(screen, part), [screen, part]);
  return null;
}
