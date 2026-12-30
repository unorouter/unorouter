import { Vendor } from "@/lib/types/enums";

import aihubmix from "thesvg/aihubmix";
import alibaba from "thesvg/alibaba";
import anthropic from "thesvg/anthropic";
import bailian from "thesvg/bailian";
import bytedance from "thesvg/bytedance";
import cohere from "thesvg/cohere";
import deepseek from "thesvg/deepseek";
import flux from "thesvg/flux";
import google from "thesvg/google";
import groq from "thesvg/groq";
import iflow from "thesvg/iflow";
import iflytekcloud from "thesvg/iflytekcloud";
import jina from "thesvg/jina-ai";
import kling from "thesvg/kling";
import kuaishou from "thesvg/kuaishou";
import meta from "thesvg/meta";
import minimax from "thesvg/minimax";
import mistral from "thesvg/mistral";
import moonshot from "thesvg/moonshot";
import openai from "thesvg/openai";
import opencode from "thesvg/opencode";
import sap from "thesvg/sap";
import stabilityAi from "thesvg/stability-ai";
import vertexai from "thesvg/vertexai-google";
import xai from "thesvg/xai";
import xiaomiMimo from "thesvg/xiaomi-mimo";
import zhipu from "thesvg/zhipu";

// These pull about 30 thesvg modules with all their variants, so they stay out of client code.
type Variants = Record<string, string>;

const ARCEE = {
  mono: '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>Arcee</title><path d="M13.236 2.377L2.751 20.493H0L11.863 0l1.373 2.377zm3.554 6.156l-9.606 11.96H4.13L15.511 6.32l1.279 2.212zm6.908 11.96H14.05l8.406-2.151 1.242 2.15zm-3.42-5.922l-7.843 5.92H8.482l10.597-7.997 1.2 2.077z"></path></svg>',
};

const ICONS: Partial<Record<Vendor, Variants>> = {
  [Vendor.ARCEE]: ARCEE,
  [Vendor.OPENAI]: openai.variants,
  [Vendor.ANTHROPIC]: anthropic.variants,
  [Vendor.GOOGLE]: google.variants,
  [Vendor.META]: meta.variants,
  [Vendor.MINIMAX]: minimax.variants,
  [Vendor.DEEPSEEK]: deepseek.variants,
  [Vendor.MISTRAL]: mistral.variants,
  [Vendor.COHERE]: cohere.variants,
  [Vendor.XAI]: xai.variants,
  [Vendor.X_AI]: xai.variants,
  [Vendor.BAILIAN]: bailian.variants,
  [Vendor.BYTEDANCE]: bytedance.variants,
  [Vendor.FLUX]: flux.variants,
  [Vendor.GROQ]: groq.variants,
  [Vendor.JINA]: jina.variants,
  [Vendor.KLING]: kling.variants,
  [Vendor.MOONSHOT]: moonshot.variants,
  [Vendor.ZHIPU]: zhipu.variants,
  [Vendor.ZHIPU_CN]: zhipu.variants,
  [Vendor.ZHIPU_AI_CODING]: zhipu.variants,
  [Vendor.STABILITY]: stabilityAi.variants,
  [Vendor.ALIBABA]: alibaba.variants,
  [Vendor.IFLOW]: iflow.variants,
  [Vendor.KUAISHOU]: kuaishou.variants,
  [Vendor.SAP]: sap.variants,
  [Vendor.VERTEX]: vertexai.variants,
  [Vendor.AIHUBMIX]: aihubmix.variants,
  [Vendor.OPENCODE]: opencode.variants,
  [Vendor.XUNFEI]: iflytekcloud.variants,
  [Vendor.XUNFEI_CN]: iflytekcloud.variants,
  [Vendor.XIAOMI]: xiaomiMimo.variants,
};

function variantsOf(vendor: string): Variants | undefined {
  const key = vendor.toLowerCase();
  const entries = Object.entries(ICONS);
  return (
    entries.find(([name]) => name === key) ??
    entries.find(([name]) => key.includes(name))
  )?.[1];
}

export function vendorIcon(vendor: string): string | undefined {
  const v = variantsOf(vendor);
  return v && (v.mono ?? v.light ?? v.default);
}

export function vendorColorIcon(vendor: string): string | undefined {
  const v = variantsOf(vendor);
  return v && (v.color ?? v.default ?? v.light ?? v.mono);
}
