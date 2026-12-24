"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AdministrativeSkeleton, type AdministrativeScreen } from "./administrative-skeleton";
import { ProfileSkeleton } from "@/modules/auth/components/profile/profile-skeleton";

const routes = new Map<string, AdministrativeScreen>([
  ["/", "dashboard"],
  ["/estrutura-eclesiastica", "organization"],
  ["/estrutura-eclesiastica/regionais", "organization"],
  ["/estrutura-eclesiastica/congregacoes", "organization"],
  ["/estrutura-eclesiastica/cargos", "organization"],
  ["/membros", "members"],
  ["/membros/novo", "newMember"],
  ["/membros/aniversariantes", "memberBirthdays"],
  ["/eventos", "events"],
  ["/documentos", "documents"],
  ["/patrimonio", "assets"],
  ["/usuarios", "users"],
  ["/auditoria", "audit"],
  ["/configuracoes", "settings"],
]);

export function AdministrativeRouteSkeleton({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/perfil") return <ProfileSkeleton />;
  const screen = /^\/membros\/[^/]+\/editar$/.test(pathname) ? "newMember" : routes.get(pathname);
  return screen ? <AdministrativeSkeleton screen={screen} /> : children;
}
