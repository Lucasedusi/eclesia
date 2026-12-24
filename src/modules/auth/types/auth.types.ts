export const ACCESS_ROLES = [
  "ADMIN",
  "SECRETARY",
  "TREASURER",
  "VIEWER",
  "ACCOUNTANT",
] as const;

export const ACCESS_SCOPES = [
  "CHURCH",
  "CONGREGATION",
] as const;

export type AccessRole = (typeof ACCESS_ROLES)[number];
export type AccessScope = (typeof ACCESS_SCOPES)[number];
export function scopesForRole(role: AccessRole): readonly AccessScope[] {
  if (role === "ADMIN") return ["CHURCH"];
  if (role === "ACCOUNTANT") return ["CONGREGATION"];
  return ACCESS_SCOPES;
}

const churchOnlyPermissions = new Set([
  "church.update", "settings.update", "audit.view", "regions.manage",
  "positions.manage", "documents.manage", "finance.settings.manage",
]);

export function scopeAllowsPermission(scope: string, key: string) {
  return scope === "CHURCH" || !(key.startsWith("assets.") || key.startsWith("events.") || key.startsWith("users.") || churchOnlyPermissions.has(key));
}

export function allowsAssetPermission(role: string, key: string) {
  return !key.startsWith("assets.") || role === "ADMIN";
}

export function canCustomizePermission(role: AccessRole, key: string, scope: AccessScope = "CHURCH") {
  if (!scopeAllowsPermission(scope, key) || !allowsAssetPermission(role, key)) return false;
  if (role === "ACCOUNTANT") return false;
  if (role === "VIEWER") return /\.view(?:_|$)/.test(key);
  return role !== "TREASURER" || !key.startsWith("events.");
}

export type AccessStatus = "ACTIVE" | "INACTIVE" | "BLOCKED";
export type ProfileStatus = "PENDING" | "ACTIVE" | "INACTIVE" | "BLOCKED";

export type ChurchSummary = {
  id: string;
  name: string;
  logoUrl: string | null;
};

export type ProfileSummary = {
  id: string;
  fullName: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  status: ProfileStatus;
};

export type AccessSummary = {
  id: string;
  churchId: string;
  role: AccessRole;
  scope: AccessScope | "REGION" | "MINISTRY";
  status: AccessStatus;
  regionId: string | null;
  congregationId: string | null;
  congregationName?: string | null;
  ministryId: string | null;
};

export type AuthContext = {
  profile: ProfileSummary;
  church: ChurchSummary;
  access: AccessSummary;
  accesses: AccessSummary[];
  availableChurches: ChurchSummary[];
  permissions: string[];
};

export type AdministrativeAccessSummary = Pick<AuthContext, "access" | "permissions"> & {
  church: Pick<ChurchSummary, "id" | "name">;
};

export type ActionState = {
  status: "idle" | "success" | "error";
  message: string;
  redirectTo?: string;
  fieldErrors?: Record<string, string[]>;
  meta?: Record<string, string>;
};

export const INITIAL_ACTION_STATE: ActionState = {
  status: "idle",
  message: "",
};

export const ROLE_LABELS: Record<AccessRole, string> = {
  ADMIN: "Administrador da Igreja",
  SECRETARY: "Secretário",
  TREASURER: "Tesoureiro",
  VIEWER: "Visualizador",
  ACCOUNTANT: "Contador",
};

export const SCOPE_LABELS: Record<AccessScope, string> = {
  CHURCH: "Toda a igreja",
  CONGREGATION: "Congregação",
};
