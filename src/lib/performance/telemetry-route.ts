export function telemetryRoute(route: string): string {
  const [pathname] = route.split(/[?#]/, 1);
  if (pathname.startsWith("/convite/")) return "/convite/[token]";
  if (pathname.startsWith("/comprovante/")) return "/comprovante/[token]";
  return pathname;
}
