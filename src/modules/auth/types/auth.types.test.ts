import { expect, it } from "vitest";
import { PERMISSIONS } from "../constants/permissions";
import { ACCESS_ROLES, ACCESS_SCOPES, scopesForRole, canCustomizePermission, scopeAllowsPermission } from "./auth.types";

it("reserva todas as permissões de Patrimônio ao administrador com escopo de igreja", () => {
  const keys = [PERMISSIONS.assetsView, PERMISSIONS.assetsManage, PERMISSIONS.assetsReportsExport];
  expect(keys).toEqual(["assets.view", "assets.manage", "assets.reports.export"]);
  for (const key of keys) {
    expect(scopeAllowsPermission("CONGREGATION", key)).toBe(false);
    for (const role of ACCESS_ROLES) {
      expect(canCustomizePermission(role, key, "CONGREGATION")).toBe(false);
      expect(canCustomizePermission(role, key, "CHURCH")).toBe(role === "ADMIN");
    }
  }
});

it("oferece apenas papéis e escopos vigentes", () => {
  expect(ACCESS_ROLES).toEqual(["ADMIN", "SECRETARY", "TREASURER", "VIEWER", "ACCOUNTANT"]);
  expect(ACCESS_SCOPES).toEqual(["CHURCH", "CONGREGATION"]);
  expect(scopesForRole("ACCOUNTANT")).toEqual(["CONGREGATION"]);
  expect(scopesForRole("ADMIN")).toEqual(["CHURCH"]);
  expect(scopesForRole("SECRETARY")).toEqual(ACCESS_SCOPES);
});

it("limita exceções do visualizador e do tesoureiro", () => {
  expect(canCustomizePermission("VIEWER", "finance.view")).toBe(true);
  expect(canCustomizePermission("VIEWER", "members.update")).toBe(false);
  expect(canCustomizePermission("VIEWER", "events.checkin")).toBe(false);
  expect(canCustomizePermission("TREASURER", "events.payments.view")).toBe(false);
  expect(canCustomizePermission("TREASURER", "finance.transactions.create")).toBe(true);
  expect(canCustomizePermission("SECRETARY", "users.invite", "CONGREGATION")).toBe(false);
  expect(canCustomizePermission("ACCOUNTANT", "finance.view")).toBe(false);
});

it("reserva Eventos para toda a igreja e preserva os limites dos papéis", () => {
  for (const key of ["events.view", "events.checkin", "events.payments.manage"]) {
    for (const role of ACCESS_ROLES) expect(canCustomizePermission(role, key, "CONGREGATION")).toBe(false);
    expect(canCustomizePermission("SECRETARY", key, "CHURCH")).toBe(true);
    expect(canCustomizePermission("TREASURER", key, "CHURCH")).toBe(false);
  }
  expect(canCustomizePermission("VIEWER", "events.view", "CHURCH")).toBe(true);
  expect(canCustomizePermission("VIEWER", "events.manage", "CHURCH")).toBe(false);
  expect(canCustomizePermission("SECRETARY", "finance.view", "CONGREGATION")).toBe(true);
});
