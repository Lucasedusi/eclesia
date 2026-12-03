import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import { ROLE_LABELS, type AuthContext } from "@/modules/auth/types/auth.types";
import { canViewBirthdays } from "@/modules/members/utils/birthday-access";
import { HeaderMenu } from "./header-menu";

export function AppHeader({ authContext }: { authContext: AuthContext }) {
  const { profile, access, availableChurches, permissions } = authContext;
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
    birthdayAccessId={canViewBirthdays(authContext) ? access.id : undefined}
    showSettings={hasPermission(permissions, PERMISSIONS.settingsView)}
  />;
}
