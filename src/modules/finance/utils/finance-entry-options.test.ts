import { describe, expect, it } from "vitest";
import { filterEntryOptions, prepareEntryOptions } from "./finance-entry-options";

const choices = [
  { value: "", text: "Selecione" },
  { value: "1", text: "Oferta de missões" },
  { value: "2", text: "Dízimo de dirigente" },
  { value: "3", text: "Oferta de culto" },
];

describe("guided entry options", () => {
  it("omits required placeholders and preserves the workflow order for short lists", () => {
    const { options, searchable } = prepareEntryOptions(choices, true);
    expect(options.map(item => item.value)).toEqual(["1", "2", "3"]);
    expect(searchable).toBe(false);
    expect(prepareEntryOptions(choices, true, true).searchable).toBe(true);
    expect(prepareEntryOptions(choices.slice(0, 1), true).options).toEqual([]);
  });

  it("keeps a valid all-units choice and counts only real options for search", () => {
    const items = Array.from({ length: 8 }, (_, i) => ({ value: String(i), text: "Unidade " + i }));
    const all = { value: "", text: "Todas as congregações" };
    const eight = prepareEntryOptions([all, ...items], false);
    expect(eight.options[0]).toMatchObject(all);
    expect(eight.searchable).toBe(false);
    expect(prepareEntryOptions([...items, { value: "9", text: "Sede" }], false).searchable).toBe(true);
  });

  it("matches every word in any order, regardless of accents, case and extra spaces", () => {
    const { options } = prepareEntryOptions(choices, true, true);
    expect(filterEntryOptions(options, "  MISSO   ofer ")).toEqual([options[0]]);
    expect(filterEntryOptions(options, "diri dizimo")).toEqual([options[1]]);
    expect(filterEntryOptions(options, "missões culto")).toEqual([]);
    expect(filterEntryOptions(options, "  ")).toBe(options);
  });

  it("matches separate numbers without reusing digits from another code", () => {
    const { options } = prepareEntryOptions([
      { value: "a", text: "Doação 2026 0" },
      { value: "b", text: "Doação 2026 1" },
      { value: "c", text: "Doação 2026 2026" },
    ], true);
    expect(filterEntryOptions(options, "doacao 2026 0")).toEqual([options[0]]);
    expect(filterEntryOptions(options, "0 2026 DOA")).toEqual([options[0]]);
    expect(filterEntryOptions(options, "2026 2026")).toEqual([options[2]]);
    expect(filterEntryOptions(options, "202 doa")).toEqual(options);
  });

  it.each([300, 500, 1000])("groups and filters %i synthetic categories without losing ids", count => {
    const items = Array.from({ length: count }, (_, i) => ({
      value: String(i), text: (i % 2 ? "Zeladoria" : "Água") + " do salão " + i,
    })).reverse();
    const { options, grouped } = prepareEntryOptions([{ value: "", text: "Todas" }, ...items], false);
    expect(grouped).toBe(true);
    expect(options.slice(0, 3).map(item => item.value)).toEqual(["", "0", "2"]);
    expect(options[1].group).toBe("A");
    expect(options.at(-1)?.group).toBe("Z");
    expect(filterEntryOptions(options, "salao agua")).toHaveLength(count / 2);
    expect(filterEntryOptions(options, (count - 1) + " zel")).toMatchObject([{ value: String(count - 1) }]);
    expect(items[0].value).toBe(String(count - 1));
  });
});
