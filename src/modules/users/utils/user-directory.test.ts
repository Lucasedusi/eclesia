import { expect, it } from "vitest";
import { readDirectoryPage, profileSearch } from "./user-directory";
import type { AccessSummary } from "../types/user-management.types";

const row = (id: string, profileId: string, role: AccessSummary["role"] = "VIEWER", status: AccessSummary["status"] = "ACTIVE") =>
  ({ id, profileId, name: profileId, email: "", role, status, scope: "CONGREGATION" as const, targetName: id });

it("keeps every unit of an accountant together across reads and resumes at the first unseen access", async () => {
  const rows = [row("1", "a"), ...["2", "3", "4", "5", "6"].map(id => row(id, "b", "ACCOUNTANT")),
    row("7", "b", "ACCOUNTANT", "BLOCKED"), row("8", "c"), row("9", "c")];
  const read = async (offset: number, size: number) => rows.slice(offset, offset + size);
  const first = await readDirectoryPage(read, 0, 2);
  expect(first.items.map(item => item.id)).toEqual(["1", "2"]);
  expect(first.items[1].targetName).toBe("2, 3, 4, 5, 6");
  expect(first.next).toBe(6);
  expect(first.items[1]).not.toHaveProperty("profileId");
  const second = await readDirectoryPage(read, first.next!, 2);
  expect(second.items.map(item => item.id)).toEqual(["7", "8"]);
  expect((await readDirectoryPage(read, second.next!, 2)).items.map(item => item.id)).toEqual(["9"]);
});

it("returns a complete short page with one read", async () => {
  let calls = 0;
  const result = await readDirectoryPage(async () => { calls++; return [row("1", "a")]; }, 0, 20);
  expect(result.next).toBeNull();
  expect(calls).toBe(1);
});

it("quotes PostgREST delimiters and escapes regular expression metacharacters in searches", () => {
  const literal = 'a,b"%_*.[test]';
  const encoded = JSON.stringify('a,b"%_\\*\\.\\[test\\]');
  expect(profileSearch(literal)).toBe(["full_name", "display_name", "email"].map(field => field + ".imatch." + encoded).join(","));
});
