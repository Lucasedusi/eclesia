"use server";
import { z } from "zod";
import { unstable_rethrow } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { listFinanceUnits } from "../services/finance-access.service";

// Absence is inconclusive, including when the original transaction is still open.
export async function checkFinanceOperation(input: unknown): Promise<boolean> {
  const key = z.uuid().safeParse(input);
  if (!key.success) return false;
  try {
    const auth = await requireAccessContext(PERMISSIONS.financeView);
    const units = (await listFinanceUnits(auth)).filter(unit => unit.capabilities?.view);
    if (!units.length) return false;
    const client = await createClient();
    const { data, error } = await client.from("financial_operations")
      .select("operation_key")
      .eq("church_id", auth.church.id)
      .eq("created_by", auth.profile.id)
      .eq("operation_key", key.data)
      .in("congregation_id", units.map(unit => unit.id))
      .is("deleted_at", null)
      .not("result", "is", null)
      .gte("created_at", new Date(Date.now() - 86400000).toISOString())
      .maybeSingle();
    return !error && data?.operation_key === key.data;
  } catch (error) {
    unstable_rethrow(error);
    return false;
  }
}
