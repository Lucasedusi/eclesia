import "server-only";

import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { organizationCatalogFetch } from "./organization-catalog-fetch";
import { cacheTags } from "@/lib/cache-tags";
import { createClient } from "@/lib/supabase/server";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import type {
  CongregationItem,
  CongregationListItem,
  OrganizationData,
  PositionItem,
  RegionCongregationSummary,
  RegionDetails,
  RegionItem,
} from "../types/organization.types";

type NamedRelation = { name: string } | { name: string }[] | null;

type RegionRow = {
  id: string;
  name: string;
  description: string | null;
  coordinator_name: string | null;
  coordinator_phone: string | null;
  display_order: number;
  status: "ACTIVE" | "INACTIVE";
  created_at: string;
  updated_at: string;
};

type CongregationListRow = {
  id: string;
  region_id: string | null;
  name: string;
  code: string | null;
  pastor_name: string | null;
  pastor_spouse_name: string | null;
  city: string | null;
  state: string | null;
  is_headquarters: boolean;
  display_order: number;
  status: "ACTIVE" | "INACTIVE";
  created_at: string;
};

type CongregationRow = CongregationListRow & {
  regions: NamedRelation;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  zip_code: string | null;
  address: string | null;
  number: string | null;
  complement: string | null;
  district: string | null;
  country: string;
  congregation_utility_accounts: { energy_unit: string | null; water_account: string | null } | null;
  notes: string | null;
  updated_at: string;
};

type PositionRow = {
  id: string;
  name: string;
  female_name: string | null;
  abbreviation: string | null;
  female_abbreviation: string | null;
  description: string | null;
  display_order: number;
  status: "ACTIVE" | "INACTIVE";
  created_at: string;
  updated_at: string;
};

type RegionCongregationRow = {
  id: string;
  name: string;
  code: string | null;
  pastor_name: string | null;
  city: string | null;
  state: string | null;
  is_headquarters: boolean;
  status: "ACTIVE" | "INACTIVE";
};

function first<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

async function loadOrganizationRows(churchId: string, churchAdmin: boolean) {
  "use cache: private";
  cacheLife("minutes");
  cacheTag(
    cacheTags.regions(churchId),
    cacheTags.congregations(churchId),
    cacheTags.roles(churchId),
  );
  const supabase = await createClient(churchAdmin ? organizationCatalogFetch(churchId) : undefined);

  const [regionsResult, congregationsResult, positionsResult] = await measureServerOperation(
    "organization.catalog",
    () => Promise.all([
      supabase
        .from("regions")
        .select("id, name, description, coordinator_name, coordinator_phone, display_order, status, created_at, updated_at")
        .eq("church_id", churchId)
        .is("deleted_at", null)
        .order("display_order")
        .order("name")
        .order("id"),
      supabase
        .from("congregations")
        .select("id, region_id, name, code, pastor_name, pastor_spouse_name, city, state, is_headquarters, display_order, status, created_at")
        .eq("church_id", churchId)
        .is("deleted_at", null)
        .order("display_order")
        .order("name")
        .order("id"),
      supabase
        .from("roles")
        .select("id, name, female_name, abbreviation, female_abbreviation, description, display_order, status, created_at, updated_at")
        .eq("church_id", churchId)
        .is("deleted_at", null)
        .order("display_order")
        .order("name")
        .order("id"),
    ]),
    { ...(churchAdmin ? { cachedFetches: 3 } : { supabaseCalls: 3 }), route: "/estrutura-eclesiastica" },
  );

  const failures = [
    { query: "regions", error: regionsResult.error },
    { query: "congregations", error: congregationsResult.error },
    { query: "positions", error: positionsResult.error },
  ].filter((entry) => entry.error);

  if (failures.length > 0) {
    console.error(
      "[organization] Failed to load ecclesiastical structure",
      failures.map(({ query, error }) => ({
        query,
        code: error?.code,
        message: error?.message,
      })),
    );
    throw new Error("ORGANIZATION_DATA_LOAD_FAILED");
  }

  return {
    regionRows: (regionsResult.data ?? []) as RegionRow[],
    congregationRows: (congregationsResult.data ?? []) satisfies CongregationListRow[],
    positionRows: (positionsResult.data ?? []) as PositionRow[],
  };
}

function mapCongregationListItem(row: CongregationListRow, regionName: string | null): CongregationListItem {
  return {
    id: row.id,
    regionId: row.region_id,
    regionName,
    name: row.name,
    code: row.code,
    pastorName: row.pastor_name,
    pastorSpouseName: row.pastor_spouse_name,
    city: row.city,
    state: row.state,
    isHeadquarters: row.is_headquarters,
    displayOrder: row.display_order,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapCongregation(row: CongregationRow): CongregationItem {
  return {
    ...mapCongregationListItem(row, first(row.regions)?.name ?? null),
    phone: row.phone,
    whatsapp: row.whatsapp,
    email: row.email,
    zipCode: row.zip_code,
    address: row.address,
    number: row.number,
    complement: row.complement,
    district: row.district,
    country: row.country,
    energy: row.congregation_utility_accounts?.energy_unit ?? null,
    water: row.congregation_utility_accounts?.water_account ?? null,
    notes: row.notes,
    updatedAt: row.updated_at,
  };
}

function mapPosition(row: PositionRow): PositionItem {
  return {
    id: row.id,
    name: row.name,
    femaleName: row.female_name,
    abbreviation: row.abbreviation,
    femaleAbbreviation: row.female_abbreviation,
    description: row.description,
    displayOrder: row.display_order,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRegionCongregation(row: RegionCongregationRow): RegionCongregationSummary {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    pastorName: row.pastor_name,
    city: row.city,
    state: row.state,
    isHeadquarters: row.is_headquarters,
    status: row.status,
  };
}

export async function getRegionDetails(regionId: string): Promise<RegionDetails | null> {
  const context = await requireAccessContext(PERMISSIONS.organizationView);
  const supabase = await createClient();

  const [regionResult, congregationsResult] = await Promise.all([
    supabase
      .from("regions")
      .select(
        "id, name, description, coordinator_name, coordinator_phone, display_order, status, created_at, updated_at",
      )
      .eq("id", regionId)
      .eq("church_id", context.church.id)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase
      .from("congregations")
      .select("id, name, code, pastor_name, city, state, is_headquarters, status")
      .eq("region_id", regionId)
      .eq("church_id", context.church.id)
      .is("deleted_at", null)
      .order("display_order")
      .order("name")
      .order("id"),
  ]);

  if (regionResult.error || congregationsResult.error) {
    console.error("[organization] Failed to load Regional details", {
      region: regionResult.error
        ? { code: regionResult.error.code, message: regionResult.error.message }
        : null,
      congregations: congregationsResult.error
        ? {
            code: congregationsResult.error.code,
            message: congregationsResult.error.message,
          }
        : null,
    });
    throw new Error("REGION_DETAILS_LOAD_FAILED");
  }

  const row = regionResult.data as RegionRow | null;
  if (!row) return null;

  const congregations = (congregationsResult.data ?? []).map((item) =>
    mapRegionCongregation(item as RegionCongregationRow),
  );

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    coordinatorName: row.coordinator_name,
    coordinatorPhone: row.coordinator_phone,
    displayOrder: row.display_order,
    status: row.status,
    congregationCount: congregations.length,
    activeCongregationCount: congregations.filter((item) => item.status === "ACTIVE").length,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    congregations,
  };
}

export async function readCongregation(
  supabase: Awaited<ReturnType<typeof createClient>>,
  churchId: string,
  congregationId: string,
): Promise<CongregationItem | null> {
  const { data, error } = await supabase
    .from("congregations")
    .select(
      "id, region_id, name, code, pastor_name, pastor_spouse_name, phone, whatsapp, email, zip_code, address, number, complement, district, city, state, country, notes, congregation_utility_accounts(energy_unit, water_account), is_headquarters, display_order, status, created_at, updated_at, regions(name)",
    )
    .eq("id", congregationId)
    .eq("church_id", churchId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    console.error("[organization] Failed to load Congregation details", {
      code: error.code,
      message: error.message,
    });
    throw new Error("CONGREGATION_DETAILS_LOAD_FAILED");
  }

  const row = data as unknown as CongregationRow | null;
  return row ? mapCongregation(row) : null;
}

export async function getCongregationDetails(
  congregationId: string,
): Promise<CongregationItem | null> {
  const context = await requireAccessContext(PERMISSIONS.organizationView);
  const supabase = await createClient();
  return readCongregation(supabase, context.church.id, congregationId);
}

async function getCatalogRegionNames(churchId: string, regions: RegionRow[], congregations: CongregationListRow[]) {
  const names = new Map(regions.map(({ id, name }) => [id, name]));
  const missing = new Set<string>();
  for (const { region_id } of congregations) {
    if (region_id && !names.has(region_id)) missing.add(region_id);
  }
  if (!missing.size) return names;

  // Keep labels that fall outside the normal Regional list's PostgREST row limit.
  const supabase = await createClient();
  const ids = [...missing];
  for (let start = 0; start < ids.length; start += 100) {
    const { data, error } = await supabase.from("regions").select("id, name")
      .eq("church_id", churchId).is("deleted_at", null).in("id", ids.slice(start, start + 100));
    if (error) throw new Error("ORGANIZATION_DATA_LOAD_FAILED");
    for (const row of data ?? []) names.set(row.id, row.name);
  }
  return names;
}

async function loadOrganizationData(): Promise<OrganizationData> {
  const context = await requireAccessContext(PERMISSIONS.organizationView);
  const isAdministrator = context.access.role === "ADMIN" && context.access.scope === "CHURCH";
  const { regionRows, congregationRows, positionRows } = await loadOrganizationRows(context.church.id, isAdministrator);
  const regionNames = await getCatalogRegionNames(context.church.id, regionRows, congregationRows);
  const congregations = congregationRows.map((row) =>
    mapCongregationListItem(row, row.region_id ? regionNames.get(row.region_id) ?? null : null),
  );
  const countsByRegion = new Map<string, { total: number; active: number }>();
  for (const { regionId, status } of congregations) {
    if (!regionId) continue;
    const counts = countsByRegion.get(regionId) ?? { total: 0, active: 0 };
    counts.total++;
    if (status === "ACTIVE") counts.active++;
    countsByRegion.set(regionId, counts);
  }
  const positions = positionRows.map(mapPosition);

  const regions: RegionItem[] = regionRows.map((row) => {
    const counts = countsByRegion.get(row.id);
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      coordinatorName: row.coordinator_name,
      coordinatorPhone: row.coordinator_phone,
      displayOrder: row.display_order,
      status: row.status,
      congregationCount: counts?.total ?? 0,
      activeCongregationCount: counts?.active ?? 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  const catalog: OrganizationData = {
    regions,
    congregations,
    positions,
    activeRegionOptions: regions
      .filter((region) => region.status === "ACTIVE")
      .map(({ id, name }) => ({ id, name })),
    stats: {
      activeRegions: regions.filter((region) => region.status === "ACTIVE").length,
      activeCongregations: congregations.filter((item) => item.status === "ACTIVE").length,
      inactiveCongregations: congregations.filter((item) => item.status === "INACTIVE").length,
      congregationsWithoutRegion: congregations.filter(
        (item) => !item.isHeadquarters && !item.regionId,
      ).length,
      activePositions: positions.filter((position) => position.status === "ACTIVE").length,
    },
    management: {
      regions: isAdministrator && context.permissions.includes(PERMISSIONS.regionsManage),
      congregationReports: context.access.scope !== "MINISTRY" && context.permissions.includes(PERMISSIONS.congregationsReportsExport),
      regionReports: context.access.scope !== "MINISTRY" && context.permissions.includes(PERMISSIONS.regionsReportsExport),
      congregations:
        isAdministrator && context.permissions.includes(PERMISSIONS.congregationsManage),
      congregationDocumentsView:
        isAdministrator &&
        context.permissions.includes(PERMISSIONS.congregationDocumentsView),
      congregationDocumentsManage:
        isAdministrator &&
        context.permissions.includes(PERMISSIONS.congregationDocumentsManage),
      positions: isAdministrator && context.permissions.includes(PERMISSIONS.positionsManage),
    },
  };
  if (process.env.VERCEL_TARGET_ENV === "staging" && process.env.PERFORMANCE_TELEMETRY_ENABLED !== "false") {
    console.info("[organization-performance]", {
      operation: "organization.catalog.size",
      catalogBytes: Buffer.byteLength(JSON.stringify(catalog)),
      congregationCount: congregations.length,
    });
  }
  return catalog;
}

// Deduplica consumidores do catálogo na mesma renderização sem compartilhar
// dados entre usuários, igrejas ou requisições.
export const getOrganizationData = cache(loadOrganizationData);
