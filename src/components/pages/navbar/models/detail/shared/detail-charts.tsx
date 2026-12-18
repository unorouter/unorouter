"use client";

import {
  formatLatency,
  formatPriceCompact,
  formatTokenCount,
} from "@/lib/utils/format/number";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CHART_ACCENT,
  CHART_AXIS_TICK,
  CHART_MARGIN,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from "./chart-primitives";

// Every recharts import of the model page lives here, loaded by lazy-charts.tsx.

export function PriceLowChart(props: {
  points: { label: string; price: number }[];
  seriesLabel: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={props.points} margin={CHART_MARGIN}>
        <XAxis
          dataKey="label"
          tick={CHART_AXIS_TICK}
          tickLine={false}
          axisLine={false}
          minTickGap={24}
        />
        <YAxis
          tick={CHART_AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(v: number) => formatPriceCompact(v)}
          domain={["auto", "auto"]}
        />
        <Tooltip
          contentStyle={CHART_TOOLTIP_STYLE}
          labelStyle={CHART_TOOLTIP_LABEL_STYLE}
          formatter={(v) => [formatPriceCompact(Number(v)), props.seriesLabel]}
        />
        <Line
          type="stepAfter"
          dataKey="price"
          stroke={CHART_ACCENT}
          strokeWidth={1.5}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function LatencyChart(props: {
  series: { label: string; ttft_ms: number }[];
  seriesLabel: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={props.series} margin={CHART_MARGIN}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
        <XAxis
          dataKey="label"
          tick={CHART_AXIS_TICK}
          className="fill-muted-foreground"
          minTickGap={24}
        />
        <YAxis
          width={44}
          tick={CHART_AXIS_TICK}
          className="fill-muted-foreground"
          domain={[0, "dataMax"]}
          allowDecimals={false}
          tickFormatter={(value: number) => formatLatency(value)}
        />
        <Tooltip
          cursor={{ stroke: "var(--border)" }}
          contentStyle={CHART_TOOLTIP_STYLE}
          labelStyle={CHART_TOOLTIP_LABEL_STYLE}
          formatter={(value) => [
            formatLatency(Number(value)),
            props.seriesLabel,
          ]}
        />
        <Line
          type="monotone"
          dataKey="ttft_ms"
          stroke={CHART_ACCENT}
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function UsageChart(props: {
  series: { label: string; tokens: number }[];
  seriesLabel: string;
  locale: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={props.series} margin={CHART_MARGIN}>
        <CartesianGrid
          strokeDasharray="3 3"
          className="stroke-border"
          vertical={false}
        />
        <XAxis
          dataKey="label"
          tick={CHART_AXIS_TICK}
          className="fill-muted-foreground"
          minTickGap={16}
        />
        <YAxis
          width={44}
          tick={CHART_AXIS_TICK}
          className="fill-muted-foreground"
          allowDecimals={false}
          tickFormatter={(value: number) =>
            formatTokenCount(value, props.locale)
          }
        />
        <Tooltip
          cursor={{ fill: "var(--muted)" }}
          contentStyle={CHART_TOOLTIP_STYLE}
          labelStyle={CHART_TOOLTIP_LABEL_STYLE}
          formatter={(value) => [
            formatTokenCount(Number(value), props.locale),
            props.seriesLabel,
          ]}
        />
        <Bar dataKey="tokens" fill={CHART_ACCENT} radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
