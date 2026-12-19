"use client";

import { startAdministrativeVisit } from "@/lib/performance/administrative-navigation";

import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, LogOut } from "lucide-react";
import { canAccessNavigationItem, mainNavigation, secondaryNavigation, type NavigationItem } from "@/constants/navigation";
import { APP_CONFIG } from "@/constants/app";
import { startRegionListTiming } from "@/modules/organization/utils/organization-timings";
import { LinkPendingIndicator } from "@/components/navigation/navigation-feedback";
import type { AdministrativeAccessSummary } from "@/modules/auth/types/auth.types";
import { useFormStatus } from "react-dom";
import { useSyncExternalStore } from "react";
import { isSidebarCollapsed, subscribeToSidebarPreference, toggleSidebar } from "./sidebar-preference";
import { logoutAction } from "@/modules/auth/actions/auth.actions";
import * as S from "./app-sidebar.styles";

type AppSidebarProps = {
  authContext: AdministrativeAccessSummary;
};

function SidebarLogout() {
  const { pending } = useFormStatus();
  return <S.FooterLogout type="submit" aria-label="Sair do sistema" title="Encerrar sessão" disabled={pending} aria-busy={pending}>
    <LogOut size={20} aria-hidden />
  </S.FooterLogout>;
}

export function AppSidebar({ authContext }: AppSidebarProps) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeToSidebarPreference, isSidebarCollapsed, () => null);

  function isActive(href: string) {
    if (href === "/") {
      return pathname === "/";
    }

    return pathname.startsWith(href);
  }

  function renderNavItem(item: NavigationItem) {
    const Icon = item.icon;
    const active = isActive(item.activePath ?? item.href);

    return (
      <S.NavItem
        key={item.href}
        href={item.href}
        onNavigate={() => {
          startAdministrativeVisit(item.href);
          if (pathname === "/" && item.href === "/estrutura-eclesiastica/regionais") startRegionListTiming();
        }}
        aria-label={item.label}
        title={collapsed ? item.label : undefined}
        $active={active}
      >
        <S.IconSlot>
          <Icon size={20} strokeWidth={1.55} />
        </S.IconSlot>

        <S.NavLabel>{item.label}</S.NavLabel>
        <LinkPendingIndicator />
        {collapsed && <S.Tooltip aria-hidden="true">{item.label}</S.Tooltip>}
      </S.NavItem>
    );
  }

  const mainItems = mainNavigation.filter(item => canAccessNavigationItem(authContext, item));
  const secondaryItems = secondaryNavigation.filter(item => canAccessNavigationItem(authContext, item));

  return (
    <S.SidebarRoot>
      <S.SidebarHeader>
        <S.Brand>
          <S.BrandSymbol $tone="white" $size={40} loading="lazy" />
          <S.BrandName>{APP_CONFIG.name}</S.BrandName>
        </S.Brand>

        {collapsed !== null && (
          <S.CollapseButton
            type="button"
            onClick={toggleSidebar}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expandir sidebar" : "Recolher sidebar"}
          >
            {collapsed ? (
              <ChevronRight size={20} strokeWidth={2} />
            ) : (
              <ChevronLeft size={18} strokeWidth={2} />
            )}
          </S.CollapseButton>
        )}
      </S.SidebarHeader>

      <S.SidebarScrollArea>
        {mainItems.length > 0 && (
          <S.NavList aria-label="Menu principal">
            {mainItems.map(renderNavItem)}
          </S.NavList>
        )}

        {mainItems.length > 0 && secondaryItems.length > 0 && <S.NavDivider />}

        {secondaryItems.length > 0 && (
          <S.NavList $secondary aria-label="Menu do sistema">
            {secondaryItems.map(renderNavItem)}
          </S.NavList>
        )}
      </S.SidebarScrollArea>

      <S.SidebarFooter title={authContext.church.name}>
        <form action={logoutAction}><SidebarLogout /></form>
        <span>{authContext.church.name}</span>
      </S.SidebarFooter>
    </S.SidebarRoot>
  );
}
