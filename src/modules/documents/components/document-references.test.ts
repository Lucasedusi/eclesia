import { expect, it } from "vitest";
import { indexDocumentReferences } from "./document-references";

it("keeps rail counts, trash, upload eligibility and the original order independent", () => {
  const active = { id: "active", name: "A", status: "ACTIVE" as const, deletedAt: null, description: null, color: null };
  const archived = { ...active, id: "archived", status: "ARCHIVED" as const };
  const deleted = { ...active, id: "deleted", deletedAt: "2026-10-10" };
  const folder = { ...active, id: "a", categoryId: active.id, physicalLocation: null };
  const folders = [
    folder, { ...folder, id: "b", status: "ARCHIVED" as const }, { ...folder, id: "c", deletedAt: deleted.deletedAt },
    { ...folder, id: "d", categoryId: archived.id }, { ...folder, id: "e", categoryId: deleted.id },
    { ...folder, id: "f", categoryId: "unknown" }, { ...folder, id: "g" },
  ];
  const index = indexDocumentReferences([active, archived, deleted], folders);
  expect(index.categoryIndex.byState.ACTIVE).toEqual([active]);
  expect(index.categoryIndex.byId.get("archived")).toBe(archived);
  expect(index.folderIndex.byState.DELETED).toEqual([folders[2]]);
  expect(index.folderIndex.byState.ARCHIVED).toEqual([folders[1]]);
  expect(index.folderCounts.get(active.id)).toBe(3);
  expect(index.uploadFolders.map(item => item.id)).toEqual(["a", "g"]);
});
