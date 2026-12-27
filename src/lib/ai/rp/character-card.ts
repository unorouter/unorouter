import { msg } from "@/lib/config/constants";
import type { CardCredits } from "@/lib/db/schema/shared";
import { rec } from "@/lib/utils/base";
import { parseCard } from "@character-foundry/character-foundry/loader";
import {
  exportCard,
  type ExportAsset,
  type ExportFormat,
} from "@character-foundry/character-foundry/exporter";
import {
  denormalizeToV3,
  type NormalizedCard,
} from "@character-foundry/character-foundry/normalizer";

type ParsedCharacterCard = {
  spec: "v2" | "v3";
  name: string;
  description?: string;
  personality?: string;
  scenario?: string;
  firstMessage?: string;
  alternateGreetings?: string[];
  exampleMessages?: string;
  systemPrompt?: string;
  postHistoryInstructions?: string;
  tags?: string[];
  credits: CardCredits | null;
  raw: Record<string, unknown>;
};

type NamedAsset = { name: string; bytes: Uint8Array; mime: string };

type CharacterCardImportResult = {
  card: ParsedCharacterCard;
  imageBytes: Uint8Array | null;
  imageMime: string | null;
  // Non-icon named image assets (RisuAI additional assets), rendered inline via
  // {{img::name}}. Only image assets are kept; sound/data are dropped.
  namedAssets: NamedAsset[];
};

const NON_EMPTY = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v : undefined;

const EXT_TO_MIME: Record<string, string> = {
  webp: "image/webp",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
};

const MIME_TO_EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpeg",
  "image/png": "png",
};

function creditsFromCardData(
  data: Record<string, unknown>,
): CardCredits | null {
  const source = Array.isArray(data.source)
    ? data.source.filter((s): s is string => typeof s === "string" && !!s)
    : [];
  const credits: CardCredits = {
    creator: NON_EMPTY(data.creator),
    creatorNotes: NON_EMPTY(data.creator_notes),
    characterVersion: NON_EMPTY(data.character_version),
    source: source.length > 0 ? source : undefined,
    license: NON_EMPTY(rec(rec(data.extensions)?.risuai)?.license),
  };
  return Object.values(credits).some(Boolean) ? credits : null;
}

export async function parseCharacterCardFile(
  file: File,
): Promise<CharacterCardImportResult> {
  const mime = file.type;
  const bytes = new Uint8Array(await file.arrayBuffer());

  let parsed;
  try {
    parsed = parseCard(bytes);
  } catch {
    throw new Error(msg("ERRORS.CARD_PARSE_FAILED"));
  }

  const data = parsed.card.data;
  if (!data?.name) {
    throw new Error(msg("ERRORS.CARD_MISSING_NAME"));
  }

  const card: ParsedCharacterCard = {
    spec: parsed.spec === "v3" ? "v3" : "v2",
    name: data.name,
    description: NON_EMPTY(data.description),
    personality: NON_EMPTY(data.personality),
    scenario: NON_EMPTY(data.scenario),
    firstMessage: NON_EMPTY(data.first_mes),
    alternateGreetings: Array.isArray(data.alternate_greetings)
      ? data.alternate_greetings.filter(
          (g): g is string => typeof g === "string" && g.trim() !== "",
        )
      : undefined,
    exampleMessages: NON_EMPTY(data.mes_example),
    systemPrompt: NON_EMPTY(data.system_prompt),
    postHistoryInstructions: NON_EMPTY(data.post_history_instructions),
    tags: Array.isArray(data.tags)
      ? data.tags.filter((t): t is string => typeof t === "string")
      : undefined,
    credits: creditsFromCardData({ ...data }),
    raw: { ...parsed.card },
  };

  const iconAsset =
    parsed.assets.find((a) => a.type === "icon") ?? parsed.assets[0];
  let imageBytes: Uint8Array | null = null;
  let imageMime: string | null = null;
  if (iconAsset?.data) {
    imageBytes = new Uint8Array(iconAsset.data);
    imageMime = EXT_TO_MIME[iconAsset.ext ?? ""] ?? "image/png";
  } else if (mime === "image/png" || mime === "image/webp") {
    imageBytes = bytes;
    imageMime = mime;
  }

  const namedAssets: NamedAsset[] = parsed.assets
    .filter(
      (a) =>
        a !== iconAsset &&
        a.data &&
        a.name &&
        a.type !== "sound" &&
        a.type !== "data",
    )
    .map((a) => ({
      name: a.name,
      bytes: new Uint8Array(a.data),
      mime: EXT_TO_MIME[a.ext ?? ""] ?? "image/png",
    }));

  return { card, imageBytes, imageMime, namedAssets };
}

type ExportableRow = {
  name: string;
  description: string | null;
  personality: string | null;
  scenario: string | null;
  firstMessage: string | null;
  alternateGreetings: string[] | null;
  exampleMessages: string | null;
  systemPrompt: string | null;
  postHistoryInstructions: string | null;
  tags: string[] | null;
  credits: CardCredits | null;
};

export function buildCCv3Card(row: ExportableRow) {
  const normalized: NormalizedCard = {
    name: row.name,
    description: row.description ?? "",
    personality: row.personality ?? "",
    scenario: row.scenario ?? "",
    firstMes: row.firstMessage ?? "",
    mesExample: row.exampleMessages ?? "",
    systemPrompt: row.systemPrompt ?? undefined,
    postHistoryInstructions: row.postHistoryInstructions ?? undefined,
    alternateGreetings: row.alternateGreetings ?? [],
    groupOnlyGreetings: [],
    tags: row.tags ?? [],
    creator: row.credits?.creator,
    creatorNotes: row.credits?.creatorNotes,
    characterVersion: row.credits?.characterVersion,
    extensions: row.credits?.license
      ? { risuai: { license: row.credits.license } }
      : {},
  };
  const card = denormalizeToV3(normalized);
  if (row.credits?.source) card.data.source = row.credits.source;
  return card;
}

export function exportCharacterCard(
  row: ExportableRow,
  avatar: { data: Uint8Array; mime: string } | null,
  format: ExportFormat,
  namedAssets: { name: string; data: Uint8Array; mime: string }[] = [],
): { data: Uint8Array; mimeType: string; ext: string } {
  const card = buildCCv3Card(row);

  const assets: ExportAsset[] = [];
  if (avatar) {
    assets.push({
      name: "main",
      type: "icon",
      ext: MIME_TO_EXT[avatar.mime] ?? "png",
      data: avatar.data,
    });
  }

  // Named image assets ride the card as "emotion" entries (the CCv3/RisuAI
  // convention for extra character images); import maps them back via {{img::}}.
  for (const asset of namedAssets) {
    assets.push({
      name: asset.name,
      type: "emotion",
      ext: MIME_TO_EXT[asset.mime] ?? "png",
      data: asset.data,
    });
  }

  if (format === "png" && assets.length === 0) {
    assets.push({
      name: "main",
      type: "icon",
      ext: "png",
      data: ONE_PIXEL_PNG,
    });
  }

  const result = exportCard(card, assets, { format });

  const OVERRIDES: Partial<
    Record<ExportFormat, { ext: string; mimeType: string }>
  > = {
    png: { ext: "png", mimeType: "image/png" },
    voxta: { ext: "voxpkg", mimeType: "application/octet-stream" },
  };
  const meta = OVERRIDES[format] ?? {
    ext: format,
    mimeType: "application/zip",
  };
  return { data: result.buffer, mimeType: meta.mimeType, ext: meta.ext };
}

const ONE_PIXEL_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06,
  0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0b, 0x49, 0x44,
  0x41, 0x54, 0x78, 0xda, 0x63, 0x60, 0x00, 0x02, 0x00, 0x00, 0x05, 0x00, 0x01,
  0xe9, 0xfa, 0xdc, 0xd8, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);
