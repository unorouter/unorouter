"use client";

import { Input } from "@/components/ui/input";
import type { ReactTable, RowData } from "@tanstack/react-table";
import type { TableFeats } from "@/lib/config/table/table-features";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";

interface DataTableGlobalFilterProps<TData extends RowData> {
  table: ReactTable<TableFeats, TData>;
  debounceMs?: number;
  placeholder?: string;
}

export function DataTableGlobalFilter<TData extends RowData>(
  props: DataTableGlobalFilterProps<TData>,
) {
  const t = useTranslations();
  const [value, setValue] = useState(props.table.state.globalFilter ?? "");

  useEffect(() => {
    const timeout = setTimeout(() => {
      props.table.setGlobalFilter(value || undefined);
    }, props.debounceMs ?? 300);

    return () => clearTimeout(timeout);
  }, [value, props.table, props.debounceMs]);

  const globalFilter = props.table.state.globalFilter ?? "";
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync local state from table filter
    setValue(globalFilter);
  }, [globalFilter]);

  return (
    <div className="relative">
      <Icon
        name="search"
        className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        placeholder={props.placeholder || t("COMMON.SEARCH")}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="max-w-sm pl-9"
      />
    </div>
  );
}
