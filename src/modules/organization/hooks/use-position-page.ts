"use client";

import { useEffect, useReducer, useState } from "react";
import { listPositionsAction } from "../actions/organization.actions";
import type { OrganizationDetailsState, PositionPage } from "../types/organization.types";

type Result = OrganizationDetailsState<PositionPage>;

export function usePositionPage(
  initial: PositionPage | null | undefined, search: string, status: string, sort: string, page: number,
) {
  const [revision, reload] = useReducer((value: number) => value + 1, 0);
  const [completed, setCompleted] = useState<{ key: string; result: Result } | null>(null);
  const key = JSON.stringify([search, status, sort, page, revision]);
  // Other tabs never load positions. The first page arrives with the route.
  const enabled = initial !== undefined;
  const useInitialPage = enabled && !revision && !search && status === "ALL" && sort === "ORDER" && page === 1;

  useEffect(() => {
    if (!enabled || useInitialPage) return;
    let current = true;
    const timer = window.setTimeout(() => {
      void listPositionsAction({ search, status, sort, page }).then(
        result => { if (current) setCompleted({ key, result }); },
        () => {
          if (current) setCompleted({ key, result: { status: "error", message: "Não foi possível carregar os cargos." } });
        },
      );
    }, search && page === 1 ? 250 : 0);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [enabled, key, page, search, sort, status, useInitialPage]);

  if (useInitialPage) return {
    reload, loading: false, data: initial,
    error: initial ? null : "Não foi possível carregar os cargos.",
  };

  const result = enabled && completed?.key === key ? completed.result : null;
  return {
    reload,
    loading: enabled && result === null,
    error: result?.status === "error" ? result.message : null,
    data: result?.status === "success" ? result.data : null,
  };
}
