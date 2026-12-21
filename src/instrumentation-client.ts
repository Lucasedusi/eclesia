import { checkAdministrativeDestination, startAdministrativeVisit } from "@/lib/performance/administrative-navigation";
import { trackLoginNavigation } from "@/modules/auth/utils/login-timings";

if (process.env.NEXT_PUBLIC_ADMIN_NAVIGATION_TIMINGS === "true") {
  startAdministrativeVisit(window.location.pathname, true);
}

if (process.env.NEXT_PUBLIC_LOGIN_TIMINGS === "true") {
  trackLoginNavigation(window.location.pathname, 0);
}

// Uma navegação antes do fim da hidratação pode deixar o <head> inicial
// junto ao novo. Acompanhe só a primeira substituição, sem atrasar a abertura.
let firstNavigation = true;

function watchInitialMetadata() {
  const head = document.head;
  const marker = 'meta[name="application-name"]';
  const initial = head.querySelector(marker);
  // A proteção também vale no painel com a instalação suspensa.
  if (!initial) return;

  const original = head.querySelectorAll(
    'title,meta[name="application-name"],meta[name="description"],meta[name^="apple-mobile-web-app-"],' +
    'meta[name="mobile-web-app-capable"],link[rel="icon"],link[rel="manifest"],' +
    'link[rel="apple-touch-icon"],link[rel="apple-touch-startup-image"]',
  );
  const observer = new MutationObserver(() => {
    if (!initial.isConnected) {
      observer.disconnect();
    } else if (head.querySelectorAll(marker).length > 1) {
      observer.disconnect();
      original.forEach(node => node.remove());
    }
  });
  observer.observe(head, { childList: true });
}

export function onRouterTransitionStart(url: string) {
  if (firstNavigation) {
    firstNavigation = false;
    watchInitialMetadata();
  }
  if (process.env.NEXT_PUBLIC_ADMIN_NAVIGATION_TIMINGS === "true") {
    checkAdministrativeDestination(new URL(url, window.location.href).pathname);
  }
  if (process.env.NEXT_PUBLIC_LOGIN_TIMINGS === "true") {
    trackLoginNavigation(new URL(url, window.location.href).pathname, performance.now(), window.location.pathname);
  }
}
