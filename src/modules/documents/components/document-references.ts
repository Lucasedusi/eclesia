import type {
  DocumentCategoryItem,
  DocumentEffectiveStatus,
  DocumentFolderItem,
} from "../types/document.types";

function indexByState<T extends DocumentCategoryItem | DocumentFolderItem>(items: T[]) {
  const byId = new Map<string, T>();
  const byState: Record<DocumentEffectiveStatus, T[]> = { ACTIVE: [], ARCHIVED: [], DELETED: [] };
  for (const item of items) {
    byId.set(item.id, item);
    byState[item.deletedAt ? "DELETED" : item.status].push(item);
  }
  return { byId, byState };
}

export function indexDocumentReferences(categories: DocumentCategoryItem[], folders: DocumentFolderItem[]) {
  const categoryIndex = indexByState(categories);
  const folderIndex = indexByState(folders);
  const folderCounts = new Map<string, number>();
  const uploadFolders: DocumentFolderItem[] = [];
  for (const folder of folders) {
    if (folder.deletedAt) continue;
    // The rail includes archived folders in its count. Uploads require both records to be active.
    const id = folder.categoryId;
    folderCounts.set(id, (folderCounts.get(id) ?? 0) + 1);
    const category = categoryIndex.byId.get(id);
    if (folder.status === "ACTIVE" && category?.status === "ACTIVE" && !category.deletedAt) {
      uploadFolders.push(folder);
    }
  }
  return { categoryIndex, folderIndex, folderCounts, uploadFolders };
}
