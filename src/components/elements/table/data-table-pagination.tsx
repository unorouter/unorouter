"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PAGE_SIZE_OPTIONS } from "@/lib/config/constants";
import type { ReactTable, RowData } from "@tanstack/react-table";
import type { TableFeats } from "@/lib/config/table/table-features";
import { useTranslations } from "next-intl";

interface DataTablePaginationProps<TData extends RowData> {
  table: ReactTable<TableFeats, TData>;
  total?: number;
}

export function DataTablePagination<TData extends RowData>(
  props: DataTablePaginationProps<TData>,
) {
  const t = useTranslations();

  return (
    <div className="flex items-center justify-between px-2">
      <div className="flex-1 font-mono text-xs text-muted-foreground">
        {t("COMMON.TOTAL_COUNT", { count: props.total ?? 0 })}
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("COMMON.ROWS")}
          </span>
          <Select
            value={`${props.table.state.pagination.pageSize}`}
            onValueChange={(value) => props.table.setPageSize(Number(value))}
          >
            <SelectTrigger className="h-8 w-17.5">
              <SelectValue
                placeholder={props.table.state.pagination.pageSize}
              />
            </SelectTrigger>
            <SelectContent side="top">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={`${size}`}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {props.table.state.pagination.pageIndex + 1} /{" "}
          {props.table.getPageCount()}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-xs"
            className="hidden lg:flex"
            onClick={() => props.table.setPageIndex(0)}
            disabled={!props.table.getCanPreviousPage()}
          >
            <Icon name="chevrons-left" className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon-xs"
            onClick={() => props.table.previousPage()}
            disabled={!props.table.getCanPreviousPage()}
          >
            <Icon name="chevron-left" className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon-xs"
            onClick={() => props.table.nextPage()}
            disabled={!props.table.getCanNextPage()}
          >
            <Icon name="chevron-right" className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon-xs"
            className="hidden lg:flex"
            onClick={() =>
              props.table.setPageIndex(props.table.getPageCount() - 1)
            }
            disabled={!props.table.getCanNextPage()}
          >
            <Icon name="chevrons-right" className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
