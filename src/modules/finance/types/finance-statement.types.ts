import type { z } from "zod";
import type { statementReportProjection } from "../validations/finance-statement.schemas";
import type { FinanceReportDocument } from "./finance-report.types";

export type StatementReportDocument = z.infer<typeof statementReportProjection> &
  Pick<FinanceReportDocument, "church" | "congregationAddress" | "emissionId" | "generatedAt"> & {
    type: "STATEMENT";
    superseded: boolean;
  };

export type StatementRuleInput = {
  name: string;
  destination: "CATHEDRAL" | "LOCAL_PASTOR";
  role: "DISTRIBUTION" | "GROSS_PREBEND" | "PREBEND_DEDUCTION";
  calculation: "ELIGIBLE_INCOME_PERCENT" | "GROSS_PREBEND_PERCENT" | "FIXED";
  percentage?: string;
  amountCents?: number;
  capCents?: number;
};
export type StatementRuleSet = {
  id: string;
  effectiveMonth: string;
  revision: number;
  items: StatementRuleInput[];
};
export type StatementVersionDTO = {
  id: string;
  month: string;
  revision: number;
  createdAt: string;
  createdBy?: string;
  createdByName?: string;
  congregationName: string;
  stale: boolean;
  sourceRevision: number;
  configurationHash: string;
  ruleSetId: string;
  totalIncomeCents: number;
  eligibleIncomeCents: number;
  excludedIncomeCents: number;
  expenseCents: number;
  grossPrebendCents: number;
  prebendDeductionCents: number;
  netPastorCents: number;
  cathedralTotalCents: number;
  distributionTotalCents: number;
  remainderCents: number;
  items: (StatementRuleInput & {
    baseCents: number;
    calculatedCents: number;
    uncappedCents?: number;
    capApplied?: boolean;
  })[];
  departments: {
    id: string;
    name: string;
    participatesInBase: boolean;
    incomeCents: number;
    versionId: string | null;
  }[];
  sources: { id: string; revision: number }[];
};

export type StatementListItem = {
  id: string;
  revision: number;
  createdAt: string;
  createdBy: string | null;
  createdByName: string;
  stale: boolean;
  superseded: boolean;
};
