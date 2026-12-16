"use client";

import type { ComponentProps } from "react";
import { PickerSelect } from "@/components/form/pickers/picker-select";
import { FinanceMobileOptions } from "./finance-entry-options";
import { filterEntryOptions, prepareEntryOptions } from "../utils/finance-entry-options";

function prepareDesktopList(...args: Parameters<typeof prepareEntryOptions>) {
  const prepared = prepareEntryOptions(...args);
  return { ...prepared, filter: (query: string) => filterEntryOptions(prepared.options, query) };
}

export function FinanceSelect({ guided, desktopEntry, alwaysSearch, ...props }: ComponentProps<typeof PickerSelect> & {
  label: string;
  guided?: boolean;
  desktopEntry?: boolean;
}) {
  return <PickerSelect {...props} tone="finance" optionsPanel={guided ? FinanceMobileOptions : props.optionsPanel}
    prepareList={desktopEntry ? prepareDesktopList : undefined}
    alwaysSearch={(guided || desktopEntry) && alwaysSearch} />;
}
