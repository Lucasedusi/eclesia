"use client";

import { createContext, startTransition, useCallback, useContext, useOptimistic, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";

type MobileTransition = {
  destination: string | null;
  navigate: (href: string, returnEntry?: ReactNode) => void;
  returnEntry: ReactNode;
  finishReturn: () => void;
};

const MobileTransitionContext = createContext<MobileTransition | null>(null);

export function MobileTransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [destination, preview] = useOptimistic<string | null>(null);

  const [returnEntry, setReturnEntry] = useState<ReactNode>(null);

  const finishReturn = useCallback(() => setReturnEntry(null), []);

  function navigate(href: string, entry: ReactNode = null) {
    window.scrollTo({ top: 0, behavior: "instant" });
    if (!destination && href === location.pathname && !location.search && !location.hash) return;
    // Commit the feedback before starting work on the destination shell.
    if (entry) flushSync(() => setReturnEntry(entry));
    else setReturnEntry(null);
    startTransition(() => {
      preview(href);
      router.push(href, { scroll: false });
    });
  }

  return <MobileTransitionContext.Provider value={{ destination, navigate, returnEntry, finishReturn }}>
    {returnEntry && <div className="mobile-return-status" role="status">
      <LoaderCircle size={18} aria-hidden="true" /> Abrindo Visão Geral…
    </div>}
    {children}
  </MobileTransitionContext.Provider>;
}

export function useMobileTransition() {
  return useContext(MobileTransitionContext);
}

// Keep the authorized chrome visible while the destination layout checks its session.
export function AdministrativeEntryFallback({ children }: { children: ReactNode }) {
  const transition = useMobileTransition();
  return transition?.returnEntry ?? children;
}
