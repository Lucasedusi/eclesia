import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";

// Indicators and birthdays stream independently, but wait on the same access decision.
// React cache keeps the value and timing local to this server render.
export const getDashboardAccess = cache(async () => {
  if (process.env.VERCEL_TARGET_ENV !== "staging") return requireAccessContext(PERMISSIONS.dashboardView);
  // Exclude the static shell's postponed render from the request measurements.
  await io();
  return measureServerOperation("dashboard.access", () => requireAccessContext(PERMISSIONS.dashboardView),
    { route: "/", supabaseCalls: null, observeRuntime: true });
});
