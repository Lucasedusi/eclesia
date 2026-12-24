import { FinanceRouteLoading } from "@/modules/finance/components/finance-shell";
import { createHash, randomUUID } from "node:crypto";
import { Suspense } from "react";
import Link from "next/link";
import { financeLocation } from "@/modules/finance/utils/finance-navigation";
import {
  resolveFinancePage,
  type FinanceSearchParams,
} from "@/modules/finance/services/finance-page.service";
import { listFinanceEntryCatalogs } from "@/modules/finance/services/finance-catalog.service";
import {
  getFinanceTransaction,
  listFinanceTransactions,
  listFinanceTransfers,
} from "@/modules/finance/services/finance-query.service";
import { financeFiltersSchema } from "@/modules/finance/validations/finance-query.schemas";
import { FinanceTransactionsWorkspace } from "@/modules/finance/components/finance-transactions-workspace";
import { todayLocal } from "@/modules/finance/utils/finance-period";
async function Content({
  searchParams,
}: {
  searchParams: FinanceSearchParams;
}) {
  const { context, month, search } = await resolveFinancePage(searchParams);
  const filters = financeFiltersSchema.parse(
    Object.fromEntries(
      Object.entries({ ...search, month }).filter(
        ([key]) => key !== "contributorCongregationId" && key in financeFiltersSchema.shape,
      ),
    ),
  );
  const [catalogs, result, transfers, detail] = await Promise.all([
    listFinanceEntryCatalogs(context),
    listFinanceTransactions(context, filters).catch((error: unknown) => {
      if (error instanceof Error && error.message === "FINANCE_DATE_RANGE_UNAVAILABLE") return null;
      throw error;
    }),
    listFinanceTransfers(context, month, Number(search.transferPage ?? 1), filters),
    typeof search.detalhe === "string" ? getFinanceTransaction(context, search.detalhe) : null,
  ]);
  if (!result) return <section className="card stack" role="alert">
    <p>A consulta por intervalo precisa de uma atualização do financeiro neste ambiente. A consulta por mês continua disponível.</p>
    <Link href={financeLocation("/financeiro/lancamentos", context.congregationId, month)}>Consultar por mês</Link>
  </section>;
  // Only a successful, request-bound list read can renew the client window.
  // The scope is opaque and never used as authority for database access.
  const { profile, access } = context.auth;
  const scopeKey = createHash("sha256").update(JSON.stringify([
    profile.id, context.churchId, access.id, access.role, access.scope, context.congregationId,
    Object.entries(context.capabilities).sort(), filters, transfers.page, detail?.id,
  ])).digest("hex");
  return (
    <FinanceTransactionsWorkspace
      key={detail?.id}
      listRead={{ scopeKey, readId: randomUUID() }}
      initialDetail={detail}
      catalogs={catalogs}
      result={result}
      transfers={transfers}
      canIssueReceipts={context.auth.access.role !== "VIEWER"}
      capabilities={context.capabilities}
      date={todayLocal()}
      initialEntry={
        search.novo === "entrada"
          ? "INCOME"
          : search.novo === "saida"
            ? "EXPENSE"
            : null
      }
      unit={context.congregationId}
      month={month}
      filters={filters}
    />
  );
}
export default function Page(props: { searchParams: FinanceSearchParams }) {
  return (
    <Suspense fallback={<FinanceRouteLoading screen="Lançamentos" />}>
      <Content {...props} />
    </Suspense>
  );
}
