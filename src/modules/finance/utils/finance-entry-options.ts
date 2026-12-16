import { normalizeSearchText } from "@/utils/normalize-search-text";

type Choice = { value: string; text: string };
type EntryOption = Choice & { normalized: string; group: string };

// Prepare only the enabled choices of the field the operator actually opened.
export function prepareEntryOptions(choices: Choice[], required: boolean, alwaysSearch = false) {
  const options = choices
    .filter(choice => !required || choice.value !== "")
    .map(choice => {
      const normalized = normalizeSearchText(choice.text);
      const group = choice.value ? normalized.charAt(0).toUpperCase() : "";
      return { ...choice, normalized, group };
    });
  const count = options.filter(option => option.value !== "").length;
  const grouped = count >= 20;
  if (grouped) {
    const collator = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
    options.sort((a, b) => Number(!b.value) - Number(!a.value) || collator.compare(a.text, b.text));
  }
  return { options, grouped, searchable: alwaysSearch || count > 8 };
}

export function filterEntryOptions(options: EntryOption[], query: string) {
  const normalized = normalizeSearchText(query);
  if (!normalized) return options;
  const terms = normalized.split(/\s+/);
  const codes = terms.filter(term => /^\d+$/.test(term));
  return options.filter(option => {
    if (!terms.every(term => option.normalized.includes(term))) return false;
    if (codes.length < 2) return true;
    // "2026 0" must not use the zero in the year as the second code.
    const available = option.normalized.match(/\d+/g);
    if (!available || available.length < codes.length) return false;
    for (const code of codes) {
      const index = available.indexOf(code);
      if (index === -1) return false;
      available.splice(index, 1);
    }
    return true;
  });
}
