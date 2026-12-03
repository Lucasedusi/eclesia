import { expect, it } from "vitest";
import { ACCESS_ROLES, ACCESS_SCOPES, scopesForRole, canCustomizePermission } from "./auth.types";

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
