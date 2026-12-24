export const ASSET_CATEGORIES = {
  REAL_ESTATE: "Imóveis",
  VEHICLE: "Veículos",
  LAND: "Terrenos",
  SOUND: "Sonorização",
  MEDIA: "Mídia",
  ELECTRONICS: "Eletrônicos",
  TOOLS: "Ferramentas",
  FURNITURE: "Móveis",
  OTHER: "Outros",
} as const;

export type AssetCategory = keyof typeof ASSET_CATEGORIES;
export const ASSET_PAGE_SIZE = 20;
export const ASSET_SEARCH_LIMIT = 160;
export const INITIAL_ASSET_FILTERS = { search: "", category: "", page: 1 } as const;
