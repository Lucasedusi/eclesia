import "server-only";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { measureServerOperation } from "@/lib/performance/server-performance";
import type { PositionPage } from "../types/organization.types";
import type { positionListSchema } from "../validations/organization.schemas";
import { organizationCatalogFetch } from "./organization-catalog-fetch";
import { requireOrganizationAccess } from "./organization-access.service";

const pageResult = z.object({
  page: z.int().positive(),
  total: z.int().nonnegative(),
  items: z.array(z.object({
    id: z.uuid(),
    name: z.string(),
    femaleName: z.string().nullable(),
    abbreviation: z.string().nullable(),
    femaleAbbreviation: z.string().nullable(),
    description: z.string().nullable(),
    displayOrder: z.int(),
    status: z.enum(["ACTIVE", "INACTIVE"]),
    createdAt: z.string(),
    updatedAt: z.string(),
  })).max(20),
});

export async function readPositionPage(filters: z.infer<typeof positionListSchema>): Promise<PositionPage | null> {
  const { context } = await requireOrganizationAccess();
  const initial = filters.page === 1 && !filters.search && filters.status === "ALL" && filters.sort === "ORDER";
  const client = await createClient(initial ? organizationCatalogFetch(context.church.id, context.access.id) : undefined);
  const args = {
    p_church_id: context.church.id,
    p_search: filters.search,
    p_status: filters.status,
    p_sort: filters.sort,
    p_page: filters.page,
  };
  const { data, error } = await measureServerOperation("organization.positions", () =>
    initial ? client.rpc("get_organization_position_page", args, { get: true }) : client.rpc("get_organization_position_page", args),
  { ...(initial ? { cachedFetches: 1 } : { supabaseCalls: 1 }), route: "/estrutura-eclesiastica/cargos" });
  if (error) return null;
  return pageResult.safeParse(data).data ?? null;
}
