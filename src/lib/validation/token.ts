import { Type as t, type Static } from "@sinclair/typebox/type";
import { msg } from "../config/constants";

export const tokenFormSchema = t.Object({
  name: t.String({
    minLength: 1,
    maxLength: 50,
    default: "",
    error: msg("FORM.ERROR.REQUIRED"),
  }),
  remain_quota: t.Number({ default: 0 }),
  unlimited_quota: t.Boolean({ default: true }),
  model_limits_enabled: t.Boolean({ default: false }),
  model_limits: t.Array(t.String(), { default: [] }),
  allow_ips: t.String({ default: "" }),
  default_reasoning_effort: t.Union(
    [
      t.Literal("off"),
      t.Literal("low"),
      t.Literal("medium"),
      t.Literal("high"),
      t.Literal("max"),
    ],
    { default: "off" },
  ),
  prompt_cache: t.Union(
    [t.Literal("auto"), t.Literal("on"), t.Literal("off")],
    {
      default: "auto",
    },
  ),
  max_input_price: t.Number({ default: 0, minimum: 0 }),
  max_output_price: t.Number({ default: 0, minimum: 0 }),
  group_mapping: t.Record(
    t.String(),
    t.Object({
      groups: t.Array(t.String(), { default: [] }),
      min: t.Optional(t.Number({ minimum: 0 })),
      max: t.Optional(t.Number({ minimum: 0 })),
      auto: t.Optional(t.Boolean()),
      order: t.Optional(t.Literal("custom")),
      exclude: t.Optional(t.Array(t.String())),
    }),
    { default: {} },
  ),
});
export type TokenFormSchema = Static<typeof tokenFormSchema>;
export type TokenPinEntry = TokenFormSchema["group_mapping"][string];
