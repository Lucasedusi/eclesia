"use client";
import { useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import { createReceiptPrinter, receiptPlatform } from "../utils/finance-thermal-print";

const subscribePlatform = () => () => {};
const readPlatform = () => receiptPlatform(navigator);

export function useReceiptPlatform() {
  return useSyncExternalStore(subscribePlatform, readPlatform, () => null);
}

export function useFinanceReceiptPrint(unit: string, scope: string) {
  const controller = useMemo(() => createReceiptPrinter(unit), [unit]);
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
  const platform = useReceiptPlatform();

  useLayoutEffect(() => {
    function onVisibility() {
      const { phase } = controller.snapshot();
      if (document.hidden && (phase === "ready" || phase === "preparing")) controller.reset();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", controller.reset);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", controller.reset);
      controller.reset();
    };
  }, [controller, scope]);
  return { ...controller, state, platform };
}
export type FinanceReceiptPrinter = ReturnType<typeof useFinanceReceiptPrint>;
