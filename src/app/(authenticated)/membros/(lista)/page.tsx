import type { Metadata } from "next";
import { AdministrativeStatsSkeleton } from "@/components/ui/administrative-skeleton";
import { Suspense } from "react";
import styles from "@/modules/members/components/member-mobile.module.css";
import { PageHeader } from "@/components/ui/page-header";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { memberListScopeKey } from "@/modules/members/services/authorized-member-list.service";
import { MemberListTabs } from "@/modules/members/components/member-list-tabs";
import { MemberManagement, MemberStatsCards } from "@/modules/members/components/member-management";
import {
  getMemberCapabilities,
  getMemberFilters,
  getMemberStats,
  getMemberListData,
  normalizeMemberListParams,
} from "@/modules/members/services/member.service";

export const metadata: Metadata = { title: "Membros" };

type Search = Promise<Record<string, string | string[] | undefined>>;
function value(input: string | string[] | undefined) { return Array.isArray(input) ? input[0] ?? "" : input ?? ""; }

async function MemberStatsContent({ promise }: { promise: ReturnType<typeof getMemberStats> }) {
  return <MemberStatsCards stats={await promise} />;
}

export default async function MembersPage({ searchParams }: { searchParams: Search }) {
  const context = await requireAccessContext(PERMISSIONS.membersViewBasic);
  const query = await searchParams;
  const params = normalizeMemberListParams({
    page: Number(value(query.page)), pageSize: Number(value(query.pageSize)) as 20 | 50 | 100,
    search: value(query.search), congregationId: value(query.congregation), regionId: value(query.region),
    roleId: value(query.role), status: query.status === undefined ? (value(query.archived) === "true" ? "" : "ACTIVE") : value(query.status), memberType: value(query.type),
    importBatchId: value(query.importBatch),
    archived: value(query.archived) === "true", sort: value(query.sort) as never,
  });
  const scopeKey = memberListScopeKey(context);
  const capabilities = getMemberCapabilities(context);
  const statsPromise = getMemberStats(context).catch(() => null);
  const list = getMemberListData(context, params);
  const filters = getMemberFilters(context).catch(() => null);

  return <>
    <div className={styles.desktopOnly}><PageHeader title="Membros" subtitle="Gerencie os cadastros de membros e crianças." badge="Administração" />
    <MemberListTabs active="list" /></div>
    <div className={styles.listLayout}>
      <Suspense fallback={<AdministrativeStatsSkeleton screen="members" />}><MemberStatsContent promise={statsPromise} /></Suspense>
      <MemberManagement key={scopeKey} accessId={context.access.id} scopeKey={scopeKey} initial={list} params={params} filters={filters} capabilities={capabilities} />
    </div>
  </>;
}
