"use client";
import Link from "next/link";
import { useFinanceDesktop } from "../hooks/use-finance-desktop";
import { releaseFinanceGuard, useFinanceResume } from "../hooks/use-finance-resume";
import { shouldResume, type FinanceListRead } from "../utils/finance-resume-policy";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useTransition,
  useOptimistic,
  useSyncExternalStore,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ChartNoAxesCombined,
  Wallet,
  ReceiptText,
  ListChecks,
  KeyRound,
  SlidersHorizontal,
  Landmark,
  BookOpenCheck,
  Files,
  Pencil,
  Trash2,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { FinanceUnit } from "../types/finance.types";
import { financeLocation } from "../utils/finance-navigation";
import { FinanceThemeProvider } from "./finance-theme-provider";
import { FinanceSkeleton } from "./finance-skeleton";
import { FinanceContextBar } from "./finance-context-bar";
import { FinanceTransactionPeriod } from "./finance-transaction-period";
import { FinanceMobileNavigation } from "./finance-mobile-navigation";
import { FinancePwaController } from "./finance-pwa-controller";
import { useMobileTransition } from "@/components/navigation/mobile-transition";
import { Workspace } from "./finance-shell.styles";
const sidebarPreference = "eclesias:finance:sidebar-collapsed";
function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("finance-sidebar-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("finance-sidebar-change", callback);
  };
}
function readSidebar() {
  try {
    return localStorage.getItem(sidebarPreference) === "true";
  } catch {
    return false;
  }
}
type Guard = {
  dirty: boolean;
  save: (() => Promise<boolean>) | undefined;
  discard: () => void | boolean;
};
type Navigation = {
  screen?: string;
  capabilities?: FinanceUnit["capabilities"];
  headquartersId?: string;
  memberUnits?: FinanceUnit[];
  navigate: (url: string, feedback?: "results") => void;
  filtering: boolean;
  refresh: () => void;
  confirmListRead: (read: FinanceListRead) => void;
  invalidateListRead: () => void;
  isPending: boolean;
  register: (guard: Guard) => () => void;
};
const NavigationContext = createContext<Navigation | null>(null);
export function FinanceRouteLoading({ screen }: { screen?: string }) {
  const navigation = useContext(NavigationContext);
  return <FinanceSkeleton screen={screen ?? navigation?.screen} capabilities={navigation?.capabilities} />;
}
export function useFinanceNavigation() {
  const value = useContext(NavigationContext);
  if (!value) throw new Error("Finance workspace missing");
  return value;
}
export function useFinanceDirtyGuard(
  dirty: boolean,
  save: (() => Promise<boolean>) | undefined,
  discard: () => void | boolean,
) {
  const { register } = useFinanceNavigation();
  useEffect(
    () => register({ dirty, save, discard }),
    [dirty, save, discard, register],
  );
}
export type FinanceShellDTO = {
  name: string;
  churchName: string;
  units: FinanceUnit[];
  isChurchAdmin?: boolean;
  defaultUnitId: string;
  defaultMonth: string;
  mobileDevice?: boolean;
  canManagePayables?: boolean;
  canUseAccounting?: boolean;
  financeOnly?: boolean;
};
export function FinanceShell({
  context,
  children,
  sessionControl,
  administrativeEntry,
}: {
  context: FinanceShellDTO;
  children: React.ReactNode;
  sessionControl?: React.ReactNode;
  administrativeEntry?: React.ReactNode;
}) {
  const mobile = useMobileTransition();
  const path = usePathname(),
    search = useSearchParams(),
    router = useRouter();
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    readSidebar,
    () => false,
  );
  function toggleSidebar() {
    try {
      localStorage.setItem(sidebarPreference, String(!collapsed));
    } catch {
      return;
    }
    window.dispatchEvent(new Event("finance-sidebar-change"));
  }
  const [navigating, startTransition] = useTransition();
  const [filtering, startFilterTransition] = useTransition();
  const isPending = navigating || filtering;
  const [menuTarget, selectPath] = useOptimistic<string | null>(null);
  const activePath = menuTarget ?? path;
  const desktop = useFinanceDesktop();
  const settingsHidden = path === "/financeiro/configuracoes" && !desktop;
  const scrollTarget = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (scrollTarget.current !== activePath) return;
    scrollTarget.current = null;
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
  }, [activePath]);
  const listRead = useRef<(FinanceListRead & { location: string; at: number | null }) | null>(null);
  const confirmListRead = useCallback((read: FinanceListRead) => {
    if (listRead.current?.readId !== read.readId)
      listRead.current = { ...read, location: location.pathname + location.search, at: Date.now() };
  }, []);
  const invalidateListRead = useCallback(() => {
    if (listRead.current) listRead.current.at = null;
  }, []);
  const refresh = useCallback(() => {
    invalidateListRead();
    startTransition(() => router.refresh());
  }, [router, invalidateListRead]);
  const push = useCallback(
    (url: string) => {
      const destination = new URL(url, window.location.origin).pathname;
      if (destination === "/" && mobile && window.matchMedia("(max-width: 760px)").matches) {
        mobile.navigate(url, administrativeEntry);
        return;
      }
      startTransition(() => {
        const menuPath = destination !== path && destination.startsWith("/financeiro") ? destination : null;
        scrollTarget.current = menuPath;
        selectPath(menuPath);
        router.push(url, { scroll: false });
      });
    },
    [administrativeEntry, mobile, path, router, selectPath],
  );
  const unit =
    context.units.find((u) => u.id === search.get("unidade")) ??
    context.units.find((u) => u.id === context.defaultUnitId)!;
  const month = search.get("mes") ?? context.defaultMonth;
  const guards = useRef(new Set<Guard>()),
    [pending, setPending] = useState<string | null>(null),
    [allowSave, setAllowSave] = useState(true),
    [saving, setSaving] = useState(false);
  const register = useCallback((g: Guard) => {
    guards.current.add(g);
    return () => {
      guards.current.delete(g);
      if (g.dirty) releaseFinanceGuard();
    };
  }, []);
  const hasDirtyGuard = useCallback(() => [...guards.current].some(guard => guard.dirty), []);
  // A PWA reload discards even a hidden draft. Resume only checks visible
  // editors, including data-finance-dirty, in useFinanceResume.
  const hasUnsavedChanges = useCallback(
    () => hasDirtyGuard() || Boolean(document.querySelector('.finance-main [data-finance-dirty="true"]')),
    [hasDirtyGuard],
  );
  useFinanceResume(refresh,
    () => hasDirtyGuard() || isPending || saving || Boolean(pending), {
      workspace: true,
      allowResume(reason, eventMs) {
        const read = listRead.current;
        if (path !== "/financeiro/lancamentos" || !read || read.location !== location.pathname + location.search)
          return true;
        // A completed transition may already cover a focus event it deferred.
        if (reason === "passive" && read.at !== null && eventMs < read.at && Date.now() >= read.at) return false;
        return shouldResume(reason, read.at, eventMs);
      },
    });
  const navigate = useCallback(
    (url: string, feedback?: "results") => {
      const dirty = [...guards.current].filter(g => g.dirty);
      if (dirty.length) {
        setAllowSave(dirty.every(g => g.save));
        setPending(url);
      }
      else if (feedback === "results") startFilterTransition(() => router.push(url, { scroll: false }));
      else push(url);
    },
    [push, router, setPending, startFilterTransition],
  );
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasDirtyGuard()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasDirtyGuard]);
  const cathedralPage = activePath === "/financeiro/contas-a-pagar" || activePath === "/financeiro/fluxo-de-caixa";
  const links = [
    {
      label: "Visão geral",
      path: "/financeiro",
      icon: ChartNoAxesCombined,
      show: true,
    },
    {
      label: "Lançamentos",
      path: "/financeiro/lancamentos",
      icon: ReceiptText,
      show: true,
    },
    {
      label: "Caixas e contas",
      path: "/financeiro/caixas",
      icon: Wallet,
      show: true,
    },
    { label: "Contas a pagar", path: "/financeiro/contas-a-pagar", icon: ListChecks, show: context.canManagePayables, desktopOnly: true },
    {
      label: "Demonstrativos",
      path: "/financeiro/demonstrativos",
      icon: Landmark,
      show: true,
    },
    {
      label: "Relatórios",
      path: "/financeiro/relatorios",
      icon: Files,
      show: true,
    },
    { label: "Contabilidade", path: "/financeiro/contabilidade", icon: BookOpenCheck, show: !context.mobileDevice && context.canUseAccounting, desktopOnly: true },
    {
      label: "Configurações",
      path: "/financeiro/configuracoes",
      icon: SlidersHorizontal,
      show: !context.mobileDevice && unit.capabilities?.manageSettings,
      desktopOnly: true,
    },
  ];
  if (administrativeEntry && mobile?.destination && !mobile.destination.startsWith("/financeiro")) {
    return administrativeEntry;
  }
  const screen = links.find((link) => link.show && link.path === activePath)?.label;
  return (
    <FinanceThemeProvider>
      <NavigationContext.Provider
        value={{ screen, memberUnits: context.isChurchAdmin ? context.units : undefined, capabilities: unit.capabilities, navigate, register, refresh, confirmListRead, invalidateListRead, isPending, filtering, headquartersId: context.units.find(u => u.isHeadquarters)?.id }}
      >
        <Workspace
          className="finance"
          data-app-shell
          data-collapsed={collapsed}
        >
          <aside className="finance-sidebar" id="finance-sidebar">
            <div className="finance-logo" role="img" aria-label="Eklesias Financeiro">
              <span className="finance-symbol" aria-hidden="true" />
              <b className="finance-nav-label">Eklesias</b>
              <small className="finance-nav-label">FIN</small>
            </div>
            <p
              className="eyebrow"
              style={{ padding: "0 15px", marginBottom: 18 }}
            >
              Gestão financeira
            </p>
            <nav aria-label="Navegação financeira">
              {links
                .filter((l) => l.show)
                .map((l) => (
                  <Link
                    key={l.path}
                    href={financeLocation(l.path, unit.id, month)}
                    title={l.label}
                    aria-label={l.label}
                    aria-current={activePath === l.path ? "page" : undefined}
                    onNavigate={(e) => {
                      e.preventDefault();
                      navigate(financeLocation(l.path, unit.id, month));
                    }}
                  >
                    <l.icon size={19} />
                    <span className="finance-nav-label">{l.label}</span>
                  </Link>
                ))}
            </nav>
            <div className="finance-bottom">
              <div className="notice" style={{ marginBottom: 24 }}>
                <span className="finance-symbol" aria-hidden="true" />
                <p>
                  Cuidar dos recursos.
                  <br />
                  <strong>Servir com transparência.</strong>
                </p>
              </div>
              {context.financeOnly && (
                <Link href="/redefinir-senha" title="Alterar minha senha" aria-label="Alterar minha senha">
                  <KeyRound size={16} />
                  <span className="finance-nav-label">Alterar minha senha</span>
                </Link>
              )}
              {!context.financeOnly && <Link
                title="Voltar ao sistema"
                aria-label="Voltar ao sistema"
                href="/"
                onNavigate={(e) => {
                  e.preventDefault();
                  navigate("/");
                }}
              >
                <ArrowLeft size={16} />
                <span className="finance-nav-label">Voltar ao sistema</span>
              </Link>}
            </div>
          </aside>
          <header className="finance-topbar">
            <button
              type="button"
              className="finance-menu-toggle finance-desktop-toggle"
              aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
              aria-expanded={!collapsed}
              aria-controls="finance-sidebar"
              onClick={toggleSidebar}
            >
              {collapsed ? (
                <ChevronRight size={16} />
              ) : (
                <ChevronLeft size={16} />
              )}
            </button>
            {cathedralPage ? <div className="finance-context finance-payables-context"><span className="finance-single-unit">Administração · Catedral</span></div> : <FinanceContextBar
              units={context.units}
              selectedUnitId={unit.id}
              isPending={isPending}
              month={month}
              transactionPeriod={activePath === "/financeiro/lancamentos" ? <FinanceTransactionPeriod
                month={month}
                dateFrom={search.get("dateFrom") ?? undefined}
                dateTo={search.get("dateTo") ?? undefined}
                onApply={(selectedMonth, range) => {
                  const query = activePath === path ? new URLSearchParams(search) : new URLSearchParams();
                  query.set("unidade", unit.id);
                  query.set("mes", selectedMonth);
                  for (const key of ["page", "transferPage", "novo", "dateFrom", "dateTo"]) query.delete(key);
                  if (range) {
                    query.set("dateFrom", range.dateFrom);
                    query.set("dateTo", range.dateTo);
                  }
                  navigate(`${activePath}?${query}`);
                }}
              /> : undefined}
              onChange={(u, m) => navigate(financeLocation(activePath, u, m))}
            />}
            <div className="row">
              {sessionControl}
              <div className="identity" style={{ textAlign: "right" }}>
                <div style={{ fontSize: 12 }}>{context.name}</div>
                <div className="muted" style={{ fontSize: 10 }}>
                  {context.churchName}
                </div>
              </div>
              <div className="finance-user" aria-hidden="true">
                {context.name
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")}
              </div>
            </div>
          </header>
          {navigating && !menuTarget && (
            <div className="finance-progress no-print" role="status">
              <span className="finance-spinner" aria-hidden="true" />
              <span className="finance-desktop-only">Atualizando financeiro…</span>
              <span className="finance-mobile-only">Atualizando</span>
            </div>
          )}
          <FinancePwaController hasUnsavedChanges={hasUnsavedChanges} />
          <main className="finance-main" key={unit.id} aria-busy={isPending}>
            {activePath !== path && screen ? <FinanceRouteLoading screen={screen} /> : children}
          </main>
          <FinanceMobileNavigation
            financeOnly={context.financeOnly}
            items={links.filter((link) => link.show && !link.desktopOnly)}
            pathname={activePath}
            unitId={unit.id}
            month={month}
            navigate={navigate}
          />
        </Workspace>
        <Modal
          open={pending !== null}
          className="finance-unsaved-modal"
          title="Há alterações não salvas"
          description={
            <>
              <span className="finance-desktop-only">Escolha o que fazer antes de mudar de tela ou congregação.</span>
              <span className="finance-mobile-only">
                {settingsHidden ? "Amplie a janela para editar ou salvar as regras." : "Continue editando ou escolha como sair desta tela."}
              </span>
            </>
          }
          busy={saving}
          onClose={() => setPending(null)}
          footer={
            <div className="finance-unsaved-actions">
              <Button variant="outline" onClick={() => setPending(null)}>
                <Pencil className="finance-mobile-only" size={22} aria-hidden="true" />
                <span className="finance-desktop-only">Continuar editando</span>
                <span className="finance-mobile-only">Editar</span>
              </Button>
              <Button
                variant="outline"
                className="finance-discard-action"
                onClick={() => {
                  for (const g of [...guards.current])
                    if (g.dirty && g.discard() === false) return;
                  const target = pending;
                  setPending(null);
                  if (target) push(target);
                }}
              >
                <Trash2 className="finance-mobile-only" size={22} aria-hidden="true" />
                <span className="finance-desktop-only">Descartar</span>
                <span className="finance-mobile-only">Descartar</span>
              </Button>
              {allowSave && <Button
                loading={saving}
                disabled={settingsHidden || saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    for (const g of [...guards.current])
                      if (g.dirty && !(await g.save?.())) return;
                    const target = pending;
                    setPending(null);
                    if (target) push(target);
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {!saving && <Save className="finance-mobile-only" size={22} aria-hidden="true" />}
                <span className="finance-desktop-only">Salvar e continuar</span>
                <span className="finance-mobile-only">Salvar</span>
              </Button>}
            </div>
          }
        />
      </NavigationContext.Provider>
    </FinanceThemeProvider>
  );
}
