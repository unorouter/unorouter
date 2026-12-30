/** @jsxImportSource ogwrap */
import { Brand, Col, Frame, Icon, Row, Text, card } from "ogwrap";
import { getPricingData } from "../data";
import { vendorColorIcon } from "../vendor-icons";

const VENDORS = [
  "openai",
  "anthropic",
  "google",
  "meta",
  "mistral",
  "deepseek",
  "xai",
  "cohere",
  "moonshot",
  "zhipu",
  "alibaba",
  "minimax",
  "bytedance",
  "flux",
  "stability",
];

/** Banners for our own profiles, always English. */
export const social = card({
  locale: "en",
  theme: "dark",
  sizes: {
    reddit: { width: 2144, height: 256, scale: 1.5 },
    "reddit-mobile": { width: 2160, height: 256, scale: 1.5 },
    discord: { width: 960, height: 540, scale: 0.8 },
    "discord-invite": { width: 1920, height: 1080, scale: 1.6 },
  },
  data: getPricingData,
  draw: ({ data, width, height }) => {
    const strip = width / height > 4;
    return (
      <Frame glow justify="center">
        <Row justify="between" gap={40}>
          <Col gap={16}>
            <Brand size={strip ? 76 : 88} />
            <Text
              muted
              size={strip ? 20 : 26}
              style={{ maxWidth: strip ? 720 : 560 }}
            >
              {`One API for ${data.modelCount}+ AI models. OpenAI, Anthropic, Google, and more.`}
            </Text>
          </Col>
          <Row
            wrap={!strip}
            justify="center"
            style={
              strip
                ? {}
                : { width: 370, flexShrink: 0, transform: "rotate(-9deg)" }
            }
          >
            {VENDORS.slice(0, strip ? 7 : 15).map((name) => (
              <Icon
                svg={vendorColorIcon(name) ?? ""}
                size={strip ? 40 : 60}
                tile
              />
            ))}
          </Row>
        </Row>
      </Frame>
    );
  },
});
