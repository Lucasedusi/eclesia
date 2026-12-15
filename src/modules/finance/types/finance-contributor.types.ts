import type { z } from "zod";
import type { contributorSearchSchema, contributorPageSchema } from "../utils/finance-contributor";
export type ContributorSearch = z.infer<typeof contributorSearchSchema>;
export type FinanceCongregationOption = { id: string; name: string };
export type ContributorPage = z.infer<typeof contributorPageSchema>;
export type ContributorOption = ContributorPage["items"][number];
