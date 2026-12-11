import { checkAdministrativeDestination, startAdministrativeVisit } from "@/lib/performance/administrative-navigation";
import { trackLoginNavigation } from "@/modules/auth/utils/login-timings";

if (process.env.NEXT_PUBLIC_ADMIN_NAVIGATION_TIMINGS === "true") {
  startAdministrativeVisit(window.location.pathname, true);
}

if (process.env.NEXT_PUBLIC_LOGIN_TIMINGS === "true") {
  trackLoginNavigation(window.location.pathname, 0);
}

export function onRouterTransitionStart(url: string) {
  if (process.env.NEXT_PUBLIC_ADMIN_NAVIGATION_TIMINGS === "true") {
    checkAdministrativeDestination(new URL(url, window.location.href).pathname);
  }
  if (process.env.NEXT_PUBLIC_LOGIN_TIMINGS === "true") {
    trackLoginNavigation(new URL(url, window.location.href).pathname, performance.now(), window.location.pathname);
  }
}
