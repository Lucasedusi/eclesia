"use client";

import { Activity, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import type { AdministrativeAccessSummary } from "@/modules/auth/types/auth.types";
import { AppSidebar } from "./app-sidebar";
import { AdminAccessContext } from "./admin-access-context";
import { MobileNavigation } from "./mobile-navigation";
import { AdministrativeSkeleton } from "@/components/ui/administrative-skeleton";
import { ProfileSkeleton } from "@/modules/auth/components/profile/profile-skeleton";
import { FinanceEntrySkeleton } from "@/modules/finance/components/finance-entry-skeleton";
import { useMobileTransition } from "@/components/navigation/mobile-transition";
import * as S from "./app-shell.styles";

type FrameProps = {
  header: React.ReactNode;
  navigationHrefs: string[];
  children: React.ReactNode;
  sidebarContext?: AdministrativeAccessSummary;
};

export function AdminShellFrame({ children, header, navigationHrefs, sidebarContext }: FrameProps) {
  const pathname = usePathname();
  const transition = useMobileTransition();
  const returnEntry = transition?.returnEntry;
  const finishReturn = transition?.finishReturn;
  useLayoutEffect(() => {
    if (sidebarContext && returnEntry) finishReturn?.();
  }, [sidebarContext, returnEntry, finishReturn]);
  const target = transition?.destination;
  const activePath = target ?? pathname;
  const pending = Boolean(target && target !== pathname);

  if (!transition) throw new Error("AppShell requer MobileTransitionProvider.");
  if (target === "/financeiro") return <FinanceEntrySkeleton screen="Visão geral" />;

  return (
    <S.ShellRoot data-app-shell data-admin-shell data-members-list={activePath === "/membros" || undefined}>
      {sidebarContext && <S.DesktopSidebarSlot>
        <AppSidebar authContext={sidebarContext} />
      </S.DesktopSidebarSlot>}

      <S.Content>
        {header}

        <S.Main>
          <S.MainInner>
            {pending && target && <MobileDestinationSkeleton href={target} />}
            <Activity mode={pending ? "hidden" : "visible"}>
              <AdminAccessContext value={sidebarContext ?? null}>{children}</AdminAccessContext>
            </Activity>
          </S.MainInner>
        </S.Main>
      </S.Content>
      <MobileNavigation hrefs={navigationHrefs} pathname={activePath} navigate={transition.navigate} />
    </S.ShellRoot>
  );
}

function MobileDestinationSkeleton({ href }: { href: string }) {
  switch (href) {
    case "/perfil": return <ProfileSkeleton />;
    case "/membros/novo": return <AdministrativeSkeleton screen="newMember" />;
    case "/membros": return <AdministrativeSkeleton screen="members" />;
    default: return <AdministrativeSkeleton screen="dashboard" />;
  }
}
