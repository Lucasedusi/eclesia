import "server-only";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { listFinanceUnits } from "@/modules/finance/services/finance-access.service";
import { listFinanceOperators } from "@/modules/finance/services/finance-operator.service";

export async function getUserFinanceAssignment(auth: AuthContext, accessId: string) {
  if (!auth.permissions.includes(PERMISSIONS.financeSettings)) return null;
  const units = await listFinanceUnits(auth);
  const authorized = units.find(unit => unit.capabilities?.manageSettings);
  if (!authorized?.capabilities) return null;
  const operators = await listFinanceOperators({
    auth, churchId: auth.church.id, congregationId: authorized.id, capabilities: authorized.capabilities,
  });
  const operator = operators.find(item => item.id === accessId);
  if (!operator) return null;
  const allowed = new Set(operator.allowedUnitIds);
  return {
    authorizationUnitId: authorized.id,
    assignment: { accessId, unitId: operator.unitId, units: units.filter(unit => allowed.has(unit.id)).map(({ id, name }) => ({ id, name })) },
  };
}
