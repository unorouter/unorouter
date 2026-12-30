/** @jsxImportSource ogwrap */
import qwen from "thesvg/qwen";
import {
  Brand,
  Col,
  Frame,
  Icon,
  Row,
  Stat,
  Text,
  badge,
  card,
  type OgNode,
  type Translate,
} from "ogwrap";
import { getPricingData } from "../data";
import { vendorColorIcon } from "../vendor-icons";

const CHAT = {
  CHAT_CHARACTERS:
    '<path d="M18 11c-1.5 0-2.5.5-3 2"/><path d="M4 6a2 2 0 0 0-2 2v4a5 5 0 0 0 5 5 8 8 0 0 1 5 2 8 8 0 0 1 5-2 5 5 0 0 0 5-5V8a2 2 0 0 0-2-2h-3a8 8 0 0 0-5 2 8 8 0 0 0-5-2z"/><path d="M6 11c1.5 0 2.5.5 3 2"/>',
  CHAT_LOREBOOKS:
    '<path d="M10 2v8l3-3 3 3V2"/><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>',
  CHAT_FREE_BYOK:
    '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="#ffffff"/>',
  CHAT_IMPORT_EXPORT:
    '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/>',
  CHAT_IMAGE_GEN:
    '<path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><circle cx="9" cy="9" r="2"/>',
  CHAT_MEMORY:
    '<path d="M12 18V5"/><path d="M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4"/><path d="M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5"/><path d="M17.997 5.125a4 4 0 0 1 2.526 5.77"/><path d="M18 18a4 4 0 0 0 2-7.464"/><path d="M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517"/><path d="M6 18a4 4 0 0 1-2-7.464"/><path d="M6.003 5.125a4 4 0 0 0-2.526 5.77"/>',
  CHAT_SCRIPTING:
    '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
  CHAT_GROUP_CHATS:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  CHAT_PERSONAS:
    '<path d="M16 10h2"/><path d="M16 14h2"/><path d="M6.17 15a3 3 0 0 1 5.66 0"/><circle cx="9" cy="11" r="2"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
  CHAT_BRANCHES:
    '<path d="M15 6a9 9 0 0 0-9 9V3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>',
} as const;

const TESTER = {
  TESTER_PROBES:
    '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>',
  TESTER_FAKES:
    '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/>',
  TESTER_FORMATS:
    '<path d="M12 22v-5"/><path d="M15 8V2"/><path d="M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z"/><path d="M9 8V2"/>',
  TESTER_PRIVATE:
    '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  TESTER_RANKINGS:
    '<path d="M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978"/><path d="M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978"/><path d="M18 9h1.5a1 1 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6 9H4.5a1 1 0 0 1 0-5H6"/>',
  TESTER_VERIFIED:
    '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
} as const;

/** A dark card with a list of what the product can do, and logos beside it on the share image. */
function Features(props: {
  name: string;
  tagline: string;
  features: Record<string, string>;
  vendors: (string | undefined)[];
  columns: number;
  stat?: OgNode;
  compact: boolean;
  wide: boolean;
  t: Translate;
}) {
  const features = Object.entries(props.features).slice(
    0,
    props.wide ? undefined : 6,
  );
  return (
    <Frame glow>
      <Row justify="between" align="start">
        <Col gap={16}>
          <Brand size={props.compact ? 84 : 72}>{props.name}</Brand>
          {!props.compact && (
            <Text size={27} muted>
              {props.tagline}
            </Text>
          )}
        </Col>
        {props.stat}
      </Row>
      {props.compact ? (
        <Row justify="center" gap={22}>
          {features.slice(0, 5).map(([, icon]) => (
            <Icon svg={icon} size={64} tile />
          ))}
        </Row>
      ) : (
        <Row gap={48}>
          <Row wrap grow gap={0} style={{ rowGap: 18 }}>
            {features.map(([key, icon]) => (
              <Row gap={18} style={{ width: "50%", paddingRight: 12 }}>
                <Icon svg={icon} size={props.wide ? 30 : 34} tile />
                <Text size={props.wide ? 24 : 27}>
                  {props.t(`BADGE.${key}`)}
                </Text>
              </Row>
            ))}
          </Row>
          {props.wide && (
            <Row
              wrap
              justify="center"
              style={{
                width: props.columns * 112,
                flexShrink: 0,
                transform: "rotate(-9deg)",
              }}
            >
              {props.vendors.map(
                (svg) => svg && <Icon svg={svg} size={54} tile />,
              )}
            </Row>
          )}
        </Row>
      )}
    </Frame>
  );
}

const CHAT_VENDORS = [
  ...["openai", "anthropic", "google", "mistral"].map(vendorColorIcon),
  qwen.variants.default,
  ...["deepseek", "xai", "zhipu", "moonshot"].map(vendorColorIcon),
];

export const chat = card({
  theme: "dark",
  sizes: badge(440, 230, 0.42),
  data: getPricingData,
  draw: ({ data, t, size, compact }) => (
    <Features
      name="CHAT"
      tagline={t("BADGE.CHAT_TAGLINE")}
      features={CHAT}
      vendors={CHAT_VENDORS}
      columns={3}
      stat={
        size === "og" && (
          <Stat
            value={`${data.modelCount}+`}
            label={t("BADGE.MODELS")}
            align="end"
          />
        )
      }
      compact={compact}
      wide={size === "og"}
      t={t}
    />
  ),
});

export const tester = card({
  theme: "dark",
  sizes: badge(440, 230, 0.42),
  draw: ({ t, size, compact }) => (
    <Features
      name="TESTER"
      tagline={t("BADGE.TESTER_TAGLINE")}
      features={TESTER}
      vendors={["anthropic", "openai", "google"].map(vendorColorIcon)}
      columns={1}
      compact={compact}
      wide={size === "og"}
      t={t}
    />
  ),
});
