import { cn } from "@/lib/utils";

function barColor(pct: number, lowN: boolean): string {
  if (lowN) return "#9ca3af"; // muted gray-400
  if (pct >= 75) return "#65c2b9"; // teal
  if (pct >= 40) return "#d1b745"; // mustard
  return "#e27553"; // terra-cotta
}

export function RankPill(props: { rank: number }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground font-mono text-xs font-semibold text-background tabular-nums">
      {props.rank}
    </span>
  );
}

export function RankBar(props: { pct: number; lowN?: boolean }) {
  const lowN = props.lowN ?? false;
  const color = barColor(props.pct, lowN);
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-2 flex-1 overflow-hidden rounded-xs bg-muted">
        <div
          className="absolute inset-y-0 left-0 rounded-xs"
          style={{
            width: `${Math.max(props.pct, 2)}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <span
        className={cn(
          "shrink-0 font-mono text-sm font-semibold tabular-nums",
          lowN && "text-muted-foreground",
        )}
        style={lowN ? undefined : { color }}
      >
        {props.pct}%
      </span>
    </div>
  );
}
