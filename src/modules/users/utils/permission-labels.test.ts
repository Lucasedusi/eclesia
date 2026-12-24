import { expect, it } from "vitest";
import { permissionLabels } from "./permission-labels";

it("associa cada chave à área e à ação em português, inclusive nos módulos legados", () => {
  const labels = permissionLabels([
    { key: "assets.view", module: "assets", name: "Consultar bens" },
    { key: "church.view", module: "church", name: "Visualizar igreja" },
    { key: "congregations.create", module: "congregations", name: "Cadastrar congregações" },
    { key: "finance.transfers.manage", module: "finance", name: "Gerenciar transferências" },
    { key: "member_history.view", module: "member_history", name: "Visualizar histórico de membros" },
    { key: "dashboard.view", module: "dashboard", name: "Visualizar dashboard" },
  ]);

  expect(labels.get("church.view")).toBe("Igreja · Visualizar igreja");
  expect(labels.get("assets.view")).toBe("Patrimônio · Consultar bens");
  expect(labels.get("congregations.create")).toBe("Congregações · Cadastrar congregações");
  expect(labels.get("finance.transfers.manage")).toBe("Financeiro · Gerenciar transferências");
  expect(labels.get("member_history.view")).toBe("Histórico de membros · Visualizar histórico de membros");
  expect(labels.get("dashboard.view")).toBe("Painel · Visualizar painel");
});

it("mantém a ação descritiva sem expor o código de um módulo novo", () => {
  const labels = permissionLabels([{ key: "new_area.view", module: "new_area", name: "Consultar registros" }]);
  expect(labels.get("new_area.view")).toBe("Consultar registros");
});
