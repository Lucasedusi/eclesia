"use client";

import { useEffect, useMemo, useReducer, useState } from "react";
import { getMemberCountsAction } from "../actions/organization-details.actions";
import type { OrganizationData, OrganizationTab } from "../types/organization.types";
import type { MemberCounts } from "../utils/member-ranking";

export function useMemberRanking(data: OrganizationData, tab: OrganizationTab, enabled: boolean) {
  const [revision, retry] = useReducer((n: number) => n + 1, 0);
  // Ignore responses after a tab, catalog, permission or ordering change.
  const request = useMemo(() => ({ data, tab, enabled, revision }), [data, tab, enabled, revision]);
  const [result, setResult] = useState<{ request: typeof request; counts: MemberCounts | null } | null>(null);

  useEffect(() => {
    const { tab, enabled, data } = request;
    if (!enabled || tab === "positions" || !data.management.memberRanking) return;
    let current = true;
    void getMemberCountsAction(tab).then(counts => {
      if (!current) return;
      const complete = counts && data[tab].every(row => Number.isSafeInteger(counts[row.id]));
      setResult({ request, counts: complete ? counts : null });
    }, () => { if (current) setResult({ request, counts: null }); });
    return () => { current = false; };
  }, [request]);

  const allowed = tab !== "positions" && data.management.memberRanking;
  const counts = result?.request === request ? result.counts : undefined;
  return {
    counts, retry, allowed,
    loading: enabled && allowed && counts === undefined,
    error: enabled && (!allowed || counts === null),
  };
}
