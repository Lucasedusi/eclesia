import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import { assetsNavigation, canAccessNavigationItem } from "@/constants/navigation";
import { ROLE_LABELS, type AuthContext } from "@/modules/auth/types/auth.types";
import { canViewBirthdays } from "@/modules/members/utils/birthday-access";
import { HeaderMenu } from "./header-menu";

export function AppHeader({ authContext }: { authContext: AuthContext }) {
  const { profile, access, availableChurches, permissions } = authContext;
  const birthdayScope = [access.id, access.scope, access.congregationId, access.regionId, access.ministryId,
    hasPermission(permissions, PERMISSIONS.membersViewFull), hasPermission(permissions, PERMISSIONS.organizationView)];
  return <HeaderMenu
    profile={{ displayName: profile.displayName, fullName: profile.fullName, email: profile.email, avatarUrl: profile.avatarUrl }}
    role={access.role}
    churchId={authContext.church.id}
    currentAccessId={access.id}
    accessOptions={authContext.accesses.filter(item => item.churchId === authContext.church.id && item.role !== "ACCOUNTANT").map(item => ({
      id: item.id,
      name: `${item.congregationName ?? (item.scope === "CHURCH" ? "Toda a igreja" : "Congregação")} · ${ROLE_LABELS[item.role]}`,
    }))}
    churches={availableChurches.map(({ id, name }) => ({ id, name }))}
    birthdayScopeKey={canViewBirthdays(authContext) ? birthdayScope.join(":") : undefined}
    showSettings={hasPermission(permissions, PERMISSIONS.settingsView)}
    showAssets={canAccessNavigationItem(authContext, assetsNavigation)}
  />;
}
