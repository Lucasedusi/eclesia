const PUBLIC_PATHS = [
  "/login",
  "/comprovante",
  "/cadastro",
  "/recuperar-senha",
  "/redefinir-senha",
  "/auth/callback",
  "/convite",
  "/inscricoes",
  "/verificar/membro",
  "/api/public/events",
  "/api/cron/documents/cleanup",
  "/api/cron/events/cleanup",
  "/api/telemetry/web-vitals",
];

export function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some(prefix => pathname === prefix || pathname.startsWith(prefix + "/"));
}
