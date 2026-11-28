"use client";

import { Suspense } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { FinanceSkeleton } from "./finance-skeleton";
import styles from "./finance-skeleton.module.css";

function EntryContent() {
  const segment = useSelectedLayoutSegment();
  return <FinanceSkeleton screen={segment === null ? "Visão geral" : undefined} />;
}

export function FinanceEntrySkeleton() {
  return (
    <div className={styles.entry} data-finance-entry>
      <div className={styles.entrySidebar} aria-hidden="true"><i /><i /><i /><i /></div>
      <div className={styles.entryHeader} aria-hidden="true"><i /><i /></div>
      <div className={styles.entryContent}>
        <Suspense fallback={<FinanceSkeleton />}><EntryContent /></Suspense>
      </div>
      <div className={styles.entryFooter} aria-hidden="true"><i /><i /><i /><i /></div>
    </div>
  );
}
