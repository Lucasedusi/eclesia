"use client";

import { useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { AppHeader } from "./app-header";
import { AppSidebar } from "./app-sidebar";
import { MobileNavigation } from "./mobile-navigation";
import { AdministrativeSkeleton } from "@/components/ui/administrative-skeleton";
import { ProfileSkeleton } from "@/modules/auth/components/profile/profile-skeleton";
import { FinanceSkeleton } from "@/modules/finance/components/finance-skeleton";
import * as S from "./app-shell.styles";

type AppShellProps = {
  children: React.ReactNode;
  authContext: AuthContext;
};

const SIDEBAR_STORAGE_KEY = "eclesias-sidebar-collapsed";

export function AppShell({ children, authContext }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [target, setTarget] = useOptimistic<string | null>(null);
  const activePath = target ?? pathname;
  const scrollTarget = useRef<string | null>(null);

  function navigate(href: string) {
    scrollTarget.current = href;
    if (href === pathname && !target) {
      window.scrollTo({ top: 0, behavior: "instant" });
      scrollTarget.current = null;
      if (!window.location.search && !window.location.hash) return;
    }
    startTransition(() => {
      setTarget(href);
      router.push(href, { scroll: false });
    });
  }

  useLayoutEffect(() => {
    if (scrollTarget.current === activePath) {
      window.scrollTo({ top: 0, behavior: "instant" });
      scrollTarget.current = null;
    }
  }, [activePath]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        setSidebarCollapsed(localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true");
      } catch {
        setSidebarCollapsed(false);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function handleToggleSidebar() {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Browsers that block storage still retain the preference for this session.
    }
  }

  return (
    <S.ShellRoot data-app-shell data-mobile-white={["/membros", "/perfil", "/membros/novo"].includes(activePath) || undefined} data-members-list={activePath === "/membros" || undefined} data-overview={activePath === "/" || undefined}>
      <S.DesktopSidebarSlot>
        <AppSidebar
          collapsed={sidebarCollapsed === true}
          onToggleCollapse={sidebarCollapsed === null ? undefined : handleToggleSidebar}
          authContext={authContext}
        />
      </S.DesktopSidebarSlot>

      <S.Content $collapsed={sidebarCollapsed === true}>
        <AppHeader authContext={authContext} />

        <S.Main>
          <S.MainInner>
            {target && target !== pathname ? <MobileDestinationSkeleton href={target} /> : children}
          </S.MainInner>
        </S.Main>
      </S.Content>
      <MobileNavigation authContext={authContext} pathname={activePath} navigate={navigate} />
    </S.ShellRoot>
  );
}

function MobileDestinationSkeleton({ href }: { href: string }) {
  switch (href) {
    case "/perfil": return <ProfileSkeleton />;
    case "/financeiro": return <FinanceSkeleton screen="Visão geral" />;
    case "/membros": return <AdministrativeSkeleton screen="members" />;
    default: return <AdministrativeSkeleton screen="dashboard" />;
  }
}
