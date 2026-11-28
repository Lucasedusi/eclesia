import type { FinanceCapabilities } from "../types/finance.types";
import styles from "./finance-skeleton.module.css";

export function FinanceSkeletonRows({ count = 4, amounts = false, overlay = false }: { count?: number; amounts?: boolean; overlay?: boolean }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} aria-hidden="true" className={overlay ? `${styles.row} finance-skeleton-block` : styles.row}>
      <span className={styles.icon} />
      <div className={styles.copy}><i /><i /></div>
      {amounts && <div className={styles.amount}><i /><i /></div>}
    </div>
  ));
}

function MobileTransactionsPreview({ capabilities }: { capabilities?: FinanceCapabilities }) {
  const actionCount = (capabilities?.create ? 2 : 0) + (capabilities?.transfer ? 1 : 0);
  return (
    <div className={styles.mobilePreview}>
      <div className="finance-transaction-actions">
        {Array.from({ length: actionCount }, (_, index) => <div className={styles.actionTile} key={index}><i /><i /></div>)}
      </div>
      <div className="card stack finance-transactions-list">
        <div>
          <div className={styles.searchFields}>
            <div className={styles.searchField}><i /><i /></div><div className={styles.filterField}><i /></div>
          </div>
          <div className={`finance-mobile-nature ${styles.nature}`}><i /><i /><i /></div>
        </div>
        <div className={styles.entries}><FinanceSkeletonRows amounts /></div>
        <div className={styles.pager}><i /><i /><i /></div>
      </div>
    </div>
  );
}

function MobileCashboxesPreview({ canManage }: { canManage: boolean }) {
  return (
    <div className={styles.mobilePreview}>
      <div>{canManage && <div className={styles.createBox} />}</div>
      <div className="finance-cashbox-grid">
        {[0, 1].map(index => (
          <div className="card stack finance-cashbox" key={index}>
            <div className={styles.boxHeading}><i /><i /><i /></div>
            <div className={styles.boxBalance}><i /><i /></div>
            <div className={`finance-account-details ${styles.boxInfo}`}><i /><i /></div>
            <i className={styles.method} />
            {canManage && <div className={`row finance-cashbox-actions ${styles.boxActions}`}><i /><i /></div>}
          </div>
        ))}
      </div>
    </div>
  );
}

function ScreenPreview({ screen, capabilities }: { screen: string; capabilities?: FinanceCapabilities }) {
  const field = <div className={styles.field} />;
  const tabs = <div className={styles.tabs}><i /><i /><i /></div>;
  const balance = <div className={styles.balance}><i /><i /></div>;
  switch (screen) {
    case "Visão geral":
      return <>
        <div className={styles.summaries}>{balance}{balance}{balance}</div>
        <div className={styles.overviewCharts}>
          <div><i /><span /></div><div><i /><span /></div>
        </div>
        <FinanceSkeletonRows amounts count={3} />
      </>;
    case "Lançamentos":
      return <>
        <div className={styles.desktopPreview}><div className={styles.actions}><i /><i /><i /></div><div className={styles.search}>{field}<i /></div>{tabs}<FinanceSkeletonRows amounts /></div>
        <MobileTransactionsPreview capabilities={capabilities} />
      </>;
    case "Relatórios":
      return <div className={styles.panel}><div className={styles.reports}><FinanceSkeletonRows count={2} /></div>{field}{field}</div>;
    case "Caixas e contas":
      return <>
        <div className={styles.desktopPreview}>{field}<div className={styles.accounts}>{balance}{balance}</div><FinanceSkeletonRows amounts count={2} /></div>
        <MobileCashboxesPreview canManage={Boolean(capabilities?.manageSettings)} />
      </>;
    case "Demonstrativos":
      return <>{balance}<div className={styles.panel}>{field}<FinanceSkeletonRows count={2} /></div></>;
    case "Contabilidade":
      return <>{tabs}<div className={styles.summaries}>{balance}{balance}{balance}</div><FinanceSkeletonRows amounts /></>;
    case "Contas a pagar":
      return <><div className={styles.accounts}>{balance}{balance}</div>{field}<FinanceSkeletonRows amounts /></>;
    default:
      return <>{tabs}<div className={styles.panel}>{field}<FinanceSkeletonRows /></div></>;
  }
}

export function FinanceSkeleton({ table = false, label, screen, capabilities }: {
  table?: boolean;
  capabilities?: FinanceCapabilities;
  label?: string;
  screen?: string;
}) {
  if (screen) {
    return (
      <div className={styles.screen} role="status" aria-label={label ?? `Carregando ${screen}`} data-finance-screen={screen}>
        <div aria-hidden="true" className={styles.stack}><ScreenPreview screen={screen} capabilities={capabilities} /></div>
      </div>
    );
  }
  const block = (height: number, width = "100%") => (
    <div
      className="finance-skeleton-block"
      style={{ height, width, borderRadius: 8, background: "var(--finance-loading-fill, #e5eee9)" }}
    />
  );
  return (
    <div
      role="status"
      aria-label={label ?? (table ? "Carregando lançamentos" : "Carregando financeiro")}
      className="finance-skeleton"
      style={{
        display: "grid",
        gap: 18,
        padding: table ? 0 : 24,
        minHeight: table ? 280 : 440,
      }}
    >
      {!table && (
        <>
          <div aria-hidden="true">{block(28, "45%")}</div>
          <div
            aria-hidden="true"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3,minmax(0,1fr))",
              gap: 16,
            }}
          >
            {[0, 1, 2].map((i) => (
              <div key={i}>{block(125)}</div>
            ))}
          </div>
        </>
      )}
      <div aria-hidden="true" style={{ display: "grid", gap: 18 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i}>{block(32, i % 2 ? "90%" : "100%")}</div>
        ))}
      </div>
    </div>
  );
}
