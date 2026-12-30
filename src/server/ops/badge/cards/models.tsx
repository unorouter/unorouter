/** @jsxImportSource ogwrap */
import type { PricingCatalogModel } from "@/openapi";
import {
  Brand,
  Col,
  Dot,
  Frame,
  Icon,
  Num,
  Pill,
  Row,
  Stat,
  Table,
  Text,
  Title,
  badge,
  card,
  type Translate,
} from "ogwrap";
import { findBadgeModel, getPricingData, type BadgePricingRow } from "../data";
import { vendorColorIcon, vendorIcon } from "../vendor-icons";

const price = (n: number) =>
  n === 0 ? "$0" : `$${n.toFixed(n < 0.01 ? 4 : 2)}`;

const saving = (row: BadgePricingRow) =>
  row.originalInputPrice
    ? Math.round((1 - row.inputPrice / row.originalInputPrice) * 100)
    : 0;

const Price = (props: { now: number; before: number | null }) => (
  <Col gap={0} align="start">
    {props.before !== null && (
      <Num value={price(props.before)} size={20} strike />
    )}
    <Num value={price(props.now)} size={28} />
  </Col>
);

export const pricing = card({
  sizes: badge(444, 300, 0.42),
  data: getPricingData,
  draw: ({ data, t, size, compact, colors }) => (
    <Frame>
      <Row>
        <Brand size={60} />
        <Text muted size={34}>
          {`| ${t("BADGE.SAVE_UP_TO")}`}
        </Text>
        <Num value={`${Math.max(0, ...data.rows.map(saving))}%`} size={34} />
      </Row>
      <Table
        columns={[5, 2, 2, 1.4]}
        gap={compact ? 34 : size === "og" ? 8 : 16}
        head={[t("BADGE.MODEL"), t("BADGE.INPUT"), t("BADGE.OUTPUT")]}
        rows={data.rows.map((row) => {
          const icon = vendorIcon(row.vendor);
          return [
            <Row gap={14}>
              {icon && <Icon svg={icon} size={34} mono />}
              <Text size={compact ? 32 : 28} lines={1}>
                {row.model}
              </Text>
            </Row>,
            <Price
              now={row.inputPrice}
              before={compact ? null : row.originalInputPrice}
            />,
            <Price
              now={row.outputPrice}
              before={compact ? null : row.originalOutputPrice}
            />,
            saving(row) > 0 && (
              <Pill size={22}>
                <Num
                  value={`-${saving(row)}%`}
                  size={22}
                  color={colors.accent}
                />
              </Pill>
            ),
          ];
        })}
      />
      {!compact && <Text size={20} muted>{`* ${t("BADGE.PRICES_NOTE")}`}</Text>}
    </Frame>
  ),
});

export const providers = card({
  sizes: badge(400, 245, 0.42),
  data: getPricingData,
  draw: ({ data, t, size, compact }) => {
    const known = data.vendorNames
      .map((name) => ({
        name,
        svg: vendorIcon(name),
        models: data.vendorModelCounts[name] ?? 0,
      }))
      .filter((vendor) => vendor.svg)
      .sort((a, b) => b.models - a.models)
      .slice(0, size === "og" ? 15 : compact ? 5 : 11);
    const more = data.vendorNames.length - known.length;
    const columns = size === "og" ? 8 : compact ? 5 : 6;
    const slot = { width: `${100 / columns}%` };
    return (
      <Frame>
        <Row gap={12}>
          <Text bold size={34}>
            {t("BADGE.POWERED_BY")}
          </Text>
          <Num value={`${data.vendorCount}+`} size={34} />
          <Text bold size={34}>
            {t("BADGE.PROVIDERS")}
          </Text>
        </Row>
        <Row wrap gap={0} style={{ rowGap: 32 }}>
          {known.map((vendor) => (
            <Col align="center" gap={8} style={slot}>
              <Icon svg={vendor.svg ?? ""} size={60} mono />
              <Row gap={8}>
                <Num value={vendor.models} size={22} />
                {!compact && (
                  <Text size={18} muted lines={1}>
                    {vendor.name}
                  </Text>
                )}
              </Row>
            </Col>
          ))}
          {!compact && more > 0 && (
            <Col align="center" gap={8} style={slot}>
              <Row justify="center" style={{ height: 60 }}>
                <Num value={`+${more}`} size={34} />
              </Row>
              <Text size={18} muted>
                {t("BADGE.MORE")}
              </Text>
            </Col>
          )}
        </Row>
        <Row>
          <Dot live />
          <Brand size={44} />
          <Text muted size={26}>
            <Num value={`${data.modelCount}+`} size={26} />
            {` ${t("BADGE.MODELS")}`}
          </Text>
        </Row>
      </Frame>
    );
  },
});

function Prices(props: {
  model: PricingCatalogModel;
  size: number;
  t: Translate;
}) {
  const model = props.model;
  if (model.is_free)
    return (
      <Text bold size={props.size * 1.1} color="#46d36a" caps>
        {props.t("BADGE.FREE")}
      </Text>
    );
  if (model.is_fixed_price)
    return (
      <Stat
        value={price(model.fixed_price)}
        label={props.t("BADGE.MODEL")}
        size={props.size}
      />
    );
  return (
    <Row gap={props.size * 1.4}>
      <Stat
        value={price(model.input_price)}
        label={props.t("BADGE.INPUT")}
        size={props.size}
      />
      <Stat
        value={price(model.output_price)}
        label={props.t("BADGE.OUTPUT")}
        size={props.size}
      />
    </Row>
  );
}

const compactTokens = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 0,
});

async function find(requested: string) {
  const model = await findBadgeModel(requested);
  return {
    name: model?.model_name ?? requested,
    icon: model && vendorColorIcon(model.vendor),
    model,
  };
}

export const model = card({
  params: ["model"],
  theme: "dark",
  data: ({ params }) => find(params.model ?? ""),
  draw: ({ data, t }) => {
    const context = data.model?.metadata?.contextWindow;
    return (
      <Frame glow>
        <Brand />
        <Row gap={40}>
          {data.icon && <Icon svg={data.icon} size={96} tile />}
          <Col>
            <Title size={data.name.length > 28 ? 48 : 64}>{data.name}</Title>
            {data.model && <Text muted>{data.model.vendor}</Text>}
          </Col>
        </Row>
        {data.model && (
          <Row justify="between" align="end">
            <Col gap={16}>
              <Prices model={data.model} size={48} t={t} />
              <Text size={20} muted>
                {t("BADGE.PRICES_NOTE")}
              </Text>
            </Col>
            {context && (
              <Stat
                value={compactTokens.format(context)}
                label={t("BADGE.CONTEXT")}
                size={48}
                align="end"
              />
            )}
          </Row>
        )}
      </Frame>
    );
  },
});

export const compare = card({
  params: ["models"],
  theme: "dark",
  data: ({ params }) => {
    const [left = "", right = ""] = (params.models ?? "")
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    return Promise.all([find(left), find(right)]);
  },
  draw: ({ data, t }) => {
    const [left, right] = data.map((side) => (
      <Col align="center" gap={24} style={{ width: 440 }}>
        {side.icon && <Icon svg={side.icon} size={76} tile />}
        <Title
          size={side.name.length > 24 ? 32 : 42}
          style={{ textAlign: "center" }}
        >
          {side.name}
        </Title>
        {side.model && <Prices model={side.model} size={36} t={t} />}
      </Col>
    ));
    return (
      <Frame glow justify="start">
        <Brand />
        <Row grow justify="between">
          {left}
          <Text bold muted size={52}>
            VS
          </Text>
          {right}
        </Row>
      </Frame>
    );
  },
});
