"use client";

import { useEffect } from "react";
import { reportLoginDashboardReady } from "@/modules/auth/utils/login-timings";

export function LoginDashboardReady() {
  useEffect(reportLoginDashboardReady, []);
  return null;
}
