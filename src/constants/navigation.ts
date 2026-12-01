import {
  CalendarDays,
  FileArchive,
  House,
  UserRound,
  type LucideIcon,
  LayoutDashboard,
  Network,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";

import type { AuthContext } from "@/modules/auth/types/auth.types";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  requiredPermission?: string;
  churchAdminOnly?: boolean;
};

export function canAccessNavigationItem(context: Pick<AuthContext, "access" | "permissions">, item: NavigationItem) {
  return (!item.requiredPermission || context.permissions.includes(item.requiredPermission))
    && (!item.churchAdminOnly || (context.access.role === "ADMIN" && context.access.scope === "CHURCH"));
}

export const mainNavigation = [
  {
    label: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
    requiredPermission: PERMISSIONS.dashboardView,
  },
  {
    label: "Organização",
    href: "/estrutura-eclesiastica",
    icon: Network,
    requiredPermission: PERMISSIONS.organizationView,
  },
  {
    label: "Membros",
    href: "/membros",
    icon: Users,
    requiredPermission: PERMISSIONS.membersViewBasic,
  },
  {
    label: "Eventos",
    href: "/eventos",
    icon: CalendarDays,
    requiredPermission: PERMISSIONS.eventsView,
  },
  {
    label: "Financeiro",
    href: "/financeiro",
    icon: Wallet,
    requiredPermission: PERMISSIONS.financeView,
  },
  {
    label: "Documentos",
    href: "/documentos",
    icon: FileArchive,
    requiredPermission: PERMISSIONS.documentsView,
    churchAdminOnly: true,
  },
];

export const secondaryNavigation = [
  {
    label: "Usuários",
    href: "/usuarios",
    icon: UserCog,
    requiredPermission: PERMISSIONS.usersView,
  },
  {
    label: "Auditoria",
    href: "/auditoria",
    icon: ShieldCheck,
    requiredPermission: PERMISSIONS.auditView,
  },
  {
    label: "Configurações",
    href: "/configuracoes",
    icon: Settings,
    requiredPermission: PERMISSIONS.settingsView,
  },
];

export const footerNavigation = [] as const;

export const mobileNavigation: NavigationItem[] = [
  { label: "Início", href: "/", icon: House, requiredPermission: PERMISSIONS.dashboardView },
  ...mainNavigation.filter(item => item.href === "/membros" || item.href === "/financeiro"),
  { label: "Perfil", href: "/perfil", icon: UserRound },
];

export const mobileProfileNavigation = [
  ...mainNavigation.filter(item => !mobileNavigation.some(tab => tab.href === item.href)),
  ...secondaryNavigation,
];
