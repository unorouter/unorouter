/** @jsxImportSource ogwrap */
import type { OgNode, OgStyle } from "ogwrap";

const RAINBOW =
  "linear-gradient(90deg, #ff2d55 0%, #ff8a00 18%, #ffd60a 34%, #34c759 52%, #00c7be 66%, #0a84ff 82%, #bf5af2 100%)";

/** A dark card with three soft colour spots around `focus` (percent of the width) and a rainbow line at the bottom. */
export function GlowFrame(props: {
  width: number;
  height: number;
  focus: number;
  intensity: number;
  layout: "strip" | "grid";
  style?: OgStyle;
  children?: OgNode;
}) {
  const strip = ((props.height * 1.1) / props.width) * 100;
  const spots =
    props.layout === "strip"
      ? [
          {
            x: props.focus - 16,
            y: 70,
            r: strip,
            from: "#ff5e7a",
            to: "#ff9a3d",
          },
          {
            x: props.focus - 2,
            y: 36,
            r: strip,
            from: "#ffd23d",
            to: "#46d36a",
          },
          {
            x: props.focus + 14,
            y: 64,
            r: strip,
            from: "#27b6e6",
            to: "#9b5cf0",
          },
        ]
      : [
          { x: 64, y: 116, r: 38, from: "#ff5e7a", to: "#ff9a3d" },
          { x: props.focus - 8, y: 54, r: 34, from: "#ffd23d", to: "#46d36a" },
          { x: 100, y: 34, r: 34, from: "#27b6e6", to: "#9b5cf0" },
        ];
  const alpha = (value: number) => `rgba(0,0,0,${value * props.intensity})`;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
        width: props.width,
        height: props.height,
        backgroundColor: "#070409",
      }}
    >
      {spots.map((spot) => {
        const r = (spot.r / 100) * props.width;
        return (
          <div
            key={spot.from}
            style={{
              position: "absolute",
              left: (spot.x / 100) * props.width - r,
              top: (spot.y / 100) * props.height - r,
              width: r * 2,
              height: r * 2,
              backgroundImage: `linear-gradient(90deg, ${spot.from}, ${spot.to})`,
              maskImage: `radial-gradient(circle closest-side, ${alpha(0.6)} 0%, ${alpha(0.26)} 40%, transparent 78%)`,
            }}
          />
        );
      })}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "relative",
          width: props.width,
          height: props.height - 1,
          boxSizing: "border-box",
          ...props.style,
        }}
      >
        {props.children}
      </div>
      <div
        style={{
          width: props.width,
          height: 1,
          backgroundImage: RAINBOW,
        }}
      />
    </div>
  );
}
