"use client";

import { useEffect, useState } from "react";
import type { OrganizationDetailsState } from "../types/organization.types";

export function useOrganizationResult<T>(request: Promise<OrganizationDetailsState<T>>) {
  const [completed, setCompleted] = useState<{
    request: typeof request;
    result: OrganizationDetailsState<T>;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void request.then((result) => {
      if (active) setCompleted({ request, result });
    });
    return () => { active = false; };
  }, [request]);

  return completed?.request === request ? completed.result : { status: "loading" as const };
}
