"use client";

import type { ComponentProps } from "react";
import { PickerSelect } from "@/components/form/pickers/picker-select";
import { FinanceMobileOptions } from "./finance-entry-options";

export function FinanceSelect({ guided, alwaysSearch, ...props }: ComponentProps<typeof PickerSelect> & {
  label: string;
  guided?: boolean;
}) {
  return <PickerSelect {...props} tone="finance" optionsPanel={guided ? FinanceMobileOptions : props.optionsPanel}
    alwaysSearch={guided && alwaysSearch} />;
}
