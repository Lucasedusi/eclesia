export const administrativeRoutes = {
  "/": "dashboard",
  "/membros": "members",
  "/estrutura-eclesiastica/regionais": "regions",
  "/estrutura-eclesiastica/congregacoes": "congregations",
  "/estrutura-eclesiastica/cargos": "positions",
  "/usuarios": "users",
  "/eventos": "events",
  "/documentos": "documents",
  "/patrimonio": "assets",
  "/auditoria": "audit",
  "/configuracoes": "settings",
} as const;

export type AdministrativeScreen = (typeof administrativeRoutes)[keyof typeof administrativeRoutes];

export function administrativeScreen(path: string): AdministrativeScreen | undefined {
  return Object.hasOwn(administrativeRoutes, path)
    ? administrativeRoutes[path as keyof typeof administrativeRoutes] : undefined;
}
