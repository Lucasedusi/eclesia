import { expect, it } from "vitest";
import { rankByMembers } from "./member-ranking";

it("ordena o conjunto completo antes da paginação, inclusive zeros e empates", () => {
  const rows = Array.from({ length: 38 }, (_, i) => ({ id: String(i), name: i === 2 ? "Água" : "Sul" }));
  const counts = Object.fromEntries(rows.map(row => [row.id, 0]));
  const ranked = rankByMembers(rows, { ...counts, 37: 345, 1: 21, 2: 21 });
  expect(ranked.slice(0, 3).map(r => r.id)).toEqual(["37", "2", "1"]);
  expect(ranked[3].memberCount).toBe(0);
  expect(rows[0].id).toBe("0");
});

it("recusa contagens incompletas em vez de inventar zeros", () => {
  expect(() => rankByMembers([{ id: "a", name: "Norte" }], {})).toThrow();
});
