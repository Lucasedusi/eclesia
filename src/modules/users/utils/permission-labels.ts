import type { PermissionOption } from "@/modules/users/types/user-management.types";

const moduleLabels = new Map([
  ["assets", "Patrimônio"],
  ["audit", "Auditoria"],
  ["church", "Igreja"],
  ["congregations", "Congregações"],
  ["dashboard", "Painel"],
  ["documents", "Documentos"],
  ["events", "Eventos"],
  ["finance", "Financeiro"],
  ["member_history", "Histórico de membros"],
  ["members", "Membros"],
  ["ministries", "Ministérios"],
  ["organization", "Organização"],
  ["permissions", "Permissões"],
  ["regions", "Regionais"],
  ["roles", "Cargos"],
  ["settings", "Configurações"],
  ["users", "Usuários"],
]);

export function permissionLabels(permissions: readonly PermissionOption[]) {
  return new Map(permissions.map(({ key, module, name }) => {
    const area = moduleLabels.get(module);
    const action = key === "dashboard.view" ? "Visualizar painel" : name;
    return [key, area ? `${area} · ${action}` : action];
  }));
}
