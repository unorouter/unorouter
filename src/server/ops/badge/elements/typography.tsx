/** @jsxImportSource ogwrap */
import type { OgStyle } from "ogwrap";
import type { ThemeColors } from "../lib/types";
import { Col, Row } from "./primitives";

export const FONT_SANS = "Space Grotesk";
export const FONT_MONO = "JetBrains Mono";

export function MonoValue(props: {
  value: string;
  c: ThemeColors;
  size?: number;
  /** Half of the digits never stop running. */
  loop?: boolean;
}) {
  return (
    <span
      effect={props.loop ? "scramble-loop" : "scramble"}
      style={{
        direction: "ltr",
        fontFamily: FONT_MONO,
        fontSize: props.size ?? 28,
        fontWeight: 700,
        color: props.c.text,
      }}
    >
      {props.value}
    </span>
  );
}

export function Label(props: {
  text: string;
  c: ThemeColors;
  size?: number;
  style?: OgStyle;
}) {
  return (
    <span
      style={{
        fontSize: props.size ?? 11,
        color: props.c.muted,
        fontFamily: FONT_SANS,
        letterSpacing: 1,
        textTransform: "uppercase",
        ...props.style,
      }}
    >
      {props.text}
    </span>
  );
}

export function Stat(props: {
  value: string;
  label: string;
  c: ThemeColors;
  size?: number;
  labelSize?: number;
  loop?: boolean;
}) {
  return (
    <Col style={{ alignItems: "flex-start" }}>
      <MonoValue
        value={props.value}
        c={props.c}
        size={props.size}
        loop={props.loop}
      />
      <Label text={props.label} c={props.c} size={props.labelSize} />
    </Col>
  );
}

export function Dot(props: {
  text: string;
  c: ThemeColors;
  dotSize?: number;
  fontSize?: number;
}) {
  return (
    <Row style={{ alignItems: "center", gap: 8, marginTop: 4 }}>
      <Row
        style={{
          width: props.dotSize ?? 5,
          height: props.dotSize ?? 5,
          borderRadius: "50%",
          backgroundColor: props.c.accent,
        }}
      />
      <span
        style={{
          fontFamily: FONT_SANS,
          fontSize: props.fontSize ?? 13,
          color: props.c.text,
        }}
      >
        {props.text}
      </span>
    </Row>
  );
}
