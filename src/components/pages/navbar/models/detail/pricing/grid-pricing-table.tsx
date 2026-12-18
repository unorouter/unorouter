import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  gridPriceParts,
  gridPricingColumns,
  type GridPricingRow,
} from "@/lib/api/pricing";
import { formatPrice } from "@/lib/utils/format/number";

type GridPricingTableProps = {
  rows: GridPricingRow[];
  priceLabel: string;
  multiplier?: number;
};

export function GridPricingTable(props: GridPricingTableProps) {
  const columns = gridPricingColumns(props.rows);
  if (columns.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            {columns.map((col) => (
              <TableHead
                key={col}
                className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
              >
                {col}
              </TableHead>
            ))}
            <TableHead className="text-right text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {props.priceLabel}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {props.rows.map((row, i) => {
            const { price, suffix } = gridPriceParts(
              row,
              props.multiplier ?? 1,
            );
            return (
              <TableRow key={i}>
                {columns.map((col) => (
                  <TableCell
                    key={col}
                    className="font-mono text-xs text-muted-foreground"
                  >
                    {String(row[col] ?? "")}
                  </TableCell>
                ))}
                <TableCell className="text-right font-mono text-xs">
                  {formatPrice(price)}
                  {suffix && (
                    <span className="ml-1 text-muted-foreground">{suffix}</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
