"use client";

import dynamic from "next/dynamic";

// recharts loads only once a chart box nears the viewport (RenderNear decides
// when these mount). The box keeps the chart height, so nothing shifts.
export const PriceLowChart = dynamic(
  () => import("./detail-charts").then((m) => m.PriceLowChart),
  { ssr: false },
);

export const LatencyChart = dynamic(
  () => import("./detail-charts").then((m) => m.LatencyChart),
  { ssr: false },
);

export const UsageChart = dynamic(
  () => import("./detail-charts").then((m) => m.UsageChart),
  { ssr: false },
);
