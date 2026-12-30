/** @jsxImportSource ogwrap */
import { env } from "@/lib/config/env";
import {
  Brand,
  Col,
  Dot,
  Frame,
  Num,
  Pill,
  Row,
  Stat,
  Text,
  Title,
  badge,
  card,
  type OgNode,
} from "ogwrap";
import { getNumbers, getStats } from "../data";

const full = (n: number) => n.toLocaleString("en-US");

const short = new Intl.NumberFormat("en-US", {
  notation: "compact",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const Point = (props: { children: OgNode }) => (
  <Row gap={12}>
    <Dot size={11} />
    {props.children}
  </Row>
);

export const brand = card({
  sizes: badge(210, 64, 0.4),
  locale: "en",
  draw: ({ size }) => (
    <Frame justify="center" align="center">
      <Brand size={size === "og" ? 150 : 62} />
    </Frame>
  ),
});

export const banner = card({
  sizes: badge(500, 105, 0.5),
  data: getStats,
  draw: ({ data, t, size }) =>
    size === "og" ? (
      <Frame justify="center" align="center" gap={64}>
        <Brand size={110} />
        <Stat
          value={full(data.token_used)}
          label={t("BADGE.TOKENS_SERVED")}
          size={104}
          align="center"
          live
        />
        <Dot size={24} live />
      </Frame>
    ) : (
      <Frame justify="center">
        <Row justify="between">
          <Brand size={52} />
          <Row gap={24}>
            <Stat
              value={full(data.token_used)}
              label={t("BADGE.TOKENS_SERVED")}
              size={40}
              live
            />
            <Dot live />
          </Row>
        </Row>
      </Frame>
    ),
});

export const square = card({
  sizes: badge(176, 176, 0.4),
  data: getStats,
  draw: ({ data, t, size }) => {
    const wide = size === "og";
    const Side = wide ? Row : Col;
    return (
      <Frame align="center" justify="center" gap={wide ? 40 : 20}>
        <Side align="center" gap={wide ? 120 : 20}>
          <Brand size={wide ? 100 : 48} stacked />
          <Stat
            value={short.format(data.token_used)}
            label={t("BADGE.TOKENS_SERVED")}
            size={wide ? 130 : 60}
            align="center"
          />
        </Side>
        <Dot live />
      </Frame>
    );
  },
});

export const hero = card({
  sizes: badge(440, 230, 0.42),
  data: getNumbers,
  draw: ({ data, t, compact }) => (
    <Frame>
      <Brand size={72} />
      <Title size={72}>{`${t("BADGE.UNIFIED_INTELLIGENCE")}.`}</Title>
      {!compact && (
        <Row wrap gap={0} style={{ rowGap: 14 }}>
          {[
            <Point>
              <Num value={`${data.pricing.modelCount}+`} />
              <Text>{t("BADGE.MODELS")}</Text>
            </Point>,
            <Point>
              <Num value={full(data.pricing.freeCount)} />
              <Text>{t("BADGE.FREE")}</Text>
              <Num value={full(data.pricing.paidCount)} />
              <Text>{t("BADGE.PAID")}</Text>
            </Point>,
            <Point>
              <Text>{t("BADGE.SMART_ROUTING")}</Text>
            </Point>,
            <Point>
              <Text>{t("BADGE.LIVE_STATS")}</Text>
            </Point>,
          ].map((point) => (
            <Row style={{ width: "50%" }}>{point}</Row>
          ))}
        </Row>
      )}
      <Row>
        <Num value={full(data.stats.token_used)} size={34} live />
        <Text muted>{t("BADGE.TOKENS_SERVED")}</Text>
        <Dot live />
      </Row>
    </Frame>
  ),
});

export const sponsor = card({
  sizes: badge(640, 230, 0.5),
  data: getNumbers,
  draw: ({ data, t, size, colors }) => (
    <Frame justify="center">
      <Row justify="between" align="stretch" gap={36}>
        <Col justify="between" gap={size === "og" ? 56 : 28}>
          <Brand size={72} />
          <Col gap={10}>
            <Text muted>{t("BADGE.UNIFIED_INTELLIGENCE_API")}</Text>
            <Point>
              <Num value={`${data.pricing.modelCount}+`} size={24} />
              <Text size={24}>{t("BADGE.MODELS_ONE_ENDPOINT_SUFFIX")}</Text>
            </Point>
            <Point>
              <Text size={24}>{t("BADGE.SMART_ROUTING")}</Text>
            </Point>
            <Point>
              <Text size={24}>{t("BADGE.CHEAPEST_API")}</Text>
            </Point>
          </Col>
          <Row>
            <Pill tone="solid">{t("BADGE.GET_STARTED")}</Pill>
          </Row>
        </Col>
        <Col
          justify="center"
          gap={size === "og" ? 40 : 24}
          style={{
            borderInlineStart: `2px solid ${colors.border}`,
            paddingInlineStart: 36,
          }}
        >
          <Row align="start">
            <Stat
              value={full(data.stats.token_used)}
              label={t("BADGE.TOKENS_SERVED")}
              size={40}
              live
            />
            <Row style={{ height: 52 }}>
              <Dot live />
            </Row>
          </Row>
          <Stat
            value={full(data.stats.count)}
            label={t("BADGE.REQUESTS")}
            size={40}
            live
          />
          <Stat
            value={full(data.stats.avg_tpm)}
            label={t("BADGE.TOKENS_MIN")}
            size={40}
            live
          />
        </Col>
      </Row>
    </Frame>
  ),
});

export const referral = card({
  params: ["ref"],
  sizes: badge(420, 140, 0.44),
  draw: ({ params, t, size, compact, colors }) => (
    <Frame>
      <Row justify="between">
        <Brand size={size === "og" ? 100 : 60} />
        <Pill tone="highlight" size={size === "og" ? 36 : 26}>
          {t("BADGE.REFERRAL")}
        </Pill>
      </Row>
      {!compact && (
        <Text size={size === "og" ? 56 : 28} muted>
          {t("BADGE.REFERRAL_CTA")}
        </Text>
      )}
      <Row
        justify="between"
        style={{
          backgroundColor: colors.border,
          borderRadius: 16,
          padding: "14px 24px",
        }}
      >
        <Text size={size === "og" ? 34 : 27} style={{ fontFamily: "mono" }}>
          {`${new URL(env.appUrl).host}/?aff=${params.ref ?? "YOUR_CODE"}`}
        </Text>
        {!compact && (
          <Pill tone="highlight" size={size === "og" ? 32 : 24}>
            {t("BADGE.GET_STARTED")}
          </Pill>
        )}
      </Row>
    </Frame>
  ),
});
