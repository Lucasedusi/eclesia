export type OrganizationStatus = "ACTIVE" | "INACTIVE";

export type CongregationDocumentCategory =
  | "WATER_BILL"
  | "ENERGY_BILL"
  | "DEED"
  | "CONTRACT"
  | "TAX_DOCUMENT"
  | "RECEIPT"
  | "OTHER";

export type CongregationDocumentItem = {
  id: string;
  title: string;
  category: CongregationDocumentCategory;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
  updatedAt: string;
};

export type RegionItem = {
  memberCount?: number;
  id: string;
  name: string;
  description: string | null;
  coordinatorName: string | null;
  coordinatorPhone: string | null;
  displayOrder: number;
  status: OrganizationStatus;
  congregationCount: number;
  activeCongregationCount: number;
  createdAt: string;
  updatedAt: string;
};

export type CongregationListItem = {
  memberCount?: number;
  id: string;
  regionId: string | null;
  regionName: string | null;
  name: string;
  code: string | null;
  pastorName: string | null;
  pastorSpouseName: string | null;
  city: string | null;
  state: string | null;
  isHeadquarters: boolean;
  displayOrder: number;
  status: OrganizationStatus;
  createdAt: string;
};

export type CongregationItem = CongregationListItem & {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  zipCode: string | null;
  address: string | null;
  number: string | null;
  complement: string | null;
  district: string | null;
  country: string;
  energy: string | null;
  water: string | null;
  notes: string | null;
  updatedAt: string;
};

export type RegionCongregationSummary = {
  id: string;
  name: string;
  code: string | null;
  pastorName: string | null;
  city: string | null;
  state: string | null;
  isHeadquarters: boolean;
  status: OrganizationStatus;
};

export type RegionDetails = RegionItem & {
  congregations: RegionCongregationSummary[];
};

export type PositionItem = {
  id: string;
  name: string;
  femaleName: string | null;
  abbreviation: string | null;
  femaleAbbreviation: string | null;
  description: string | null;
  displayOrder: number;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
};

export type OrganizationOption = {
  id: string;
  name: string;
};

export type OrganizationStats = {
  activeRegions: number;
  activeCongregations: number;
  inactiveCongregations: number;
  congregationsWithoutRegion: number;
};

export type OrganizationManagement = {
  memberRanking: boolean;
  regions: boolean;
  regionReports: boolean;
  congregationReports: boolean;
  congregations: boolean;
  congregationDocumentsView: boolean;
  congregationDocumentsManage: boolean;
  positions: boolean;
};

export type OrganizationData = {
  regions: RegionItem[];
  congregations: CongregationListItem[];
  activeRegionOptions: OrganizationOption[];
  stats: OrganizationStats;
  management: OrganizationManagement;
};

export type PositionPage = { items: PositionItem[]; total: number; page: number };

export type OrganizationActionState = {
  status: "idle" | "success" | "error";
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type OrganizationDetailsState<T> =
  | { status: "success"; data: T }
  | { status: "error"; message: string };

export type CongregationDocumentListState = {
  status: "success" | "error";
  message: string;
  documents: CongregationDocumentItem[];
};

export type CongregationDocumentUrlState = {
  status: "success" | "error";
  message: string;
  url?: string;
};

export type CongregationDocumentUploadState = {
  status: "success" | "error";
  message: string;
  fieldErrors?: Record<string, string[]>;
  documentId?: string;
  path?: string;
  token?: string;
  contentType?: string;
};

export const INITIAL_ORGANIZATION_ACTION_STATE: OrganizationActionState = {
  status: "idle",
  message: "",
};

export type OrganizationTab = "regions" | "congregations" | "positions";
