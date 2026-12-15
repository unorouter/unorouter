import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { FormControl, FormField, FormItem } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { groupDisplayLabel } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import type { PricingVendorModel } from "@/openapi";
import type { GroupDataPolicy, UserGroup } from "@/lib/validation/data-policy";
import { GroupDataPolicyBadges } from "@/components/elements/model/group-data-policy";
import { CheckIcon, MinusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Control } from "react-hook-form";
import type { TokenFormSchema, TokenPinEntry } from "@/lib/validation/token";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { SortableList } from "@/components/elements/dnd/sortable-list";

const GROUP_SEARCH_THRESHOLD = 8;
const MODEL_ROW_PX = 33;
const LIST_VIEWPORT_PX = 288;

export type GroupMapping = Record<string, TokenPinEntry>;

/**
 * Slider geometry. The interesting choices are all cheap: of the live non-zero
 * lanes 66% sit under 1x and the median is 0.70x, so a linear 0-4 track would
 * squeeze every real decision into its left quarter. The first 150 steps cover
 * 0-1x and the last 50 cover 1-4x, which keeps the 0.02x-0.04x lanes on
 * distinct steps. The stored value is always the RATIO, never the position, so
 * this curve can be retuned later without rewriting anyone's saved band.
 */
const BAND_STEPS = 200;
const BAND_KNEE_POS = 150;
const BAND_MAX = 4;

function bandPosToRatio(pos: number): number {
  if (pos <= BAND_KNEE_POS) return pos / BAND_KNEE_POS;
  return (
    1 + ((pos - BAND_KNEE_POS) / (BAND_STEPS - BAND_KNEE_POS)) * (BAND_MAX - 1)
  );
}

function bandRatioToPos(ratio: number): number {
  if (ratio <= 1) return Math.round(ratio * BAND_KNEE_POS);
  return Math.round(
    BAND_KNEE_POS +
      ((ratio - 1) / (BAND_MAX - 1)) * (BAND_STEPS - BAND_KNEE_POS),
  );
}

// A slider step lands on values like 0.2266666. Rounding here rather than at the
// input keeps the two in step, so a typed ratio is stored and shown exactly.
function roundBand(ratio: number): number {
  return Number(ratio.toFixed(3));
}

/** Groups the band currently catches, cheapest first. */
function groupsInBand(
  options: GroupOption[],
  entry: TokenPinEntry,
): GroupOption[] {
  const min = entry.min;
  const max = entry.max;
  if (min === undefined && max === undefined) return [];
  const blocked = entry.exclude ?? [];
  return options.filter(
    (o) =>
      o.ratio != null &&
      o.online &&
      !blocked.includes(o.group) &&
      (min === undefined || o.ratio >= min) &&
      (max === undefined || o.ratio <= max),
  );
}

const EMPTY_ENTRY: TokenPinEntry = { groups: [] };

/**
 * Parses stored group_mapping JSON into the entry shape. Unknown input is a
 * runtime value, not a trusted type, so every field is checked rather than
 * asserted. The legacy array form is still accepted here because a key edited
 * before the gateway migration runs would otherwise lose its pins silently.
 */
export function normalizeGroupMapping(raw: unknown): GroupMapping {
  if (typeof raw !== "object" || raw === null) return {};
  const out: GroupMapping = {};
  for (const [model, value] of Object.entries(raw)) {
    if (Array.isArray(value)) {
      out[model] = { groups: value.filter((g) => typeof g === "string") };
      continue;
    }
    if (typeof value !== "object" || value === null) continue;
    const entry: Record<string, unknown> = { ...value };
    const groups = Array.isArray(entry.groups)
      ? entry.groups.filter((g): g is string => typeof g === "string")
      : [];
    const exclude = Array.isArray(entry.exclude)
      ? entry.exclude.filter((g): g is string => typeof g === "string")
      : [];
    out[model] = {
      groups,
      min: typeof entry.min === "number" ? entry.min : undefined,
      max: typeof entry.max === "number" ? entry.max : undefined,
      auto: entry.auto === true ? true : undefined,
      order: entry.order === "custom" ? "custom" : undefined,
      exclude: exclude.length > 0 ? exclude : undefined,
    };
  }
  return out;
}

function entryOf(mapping: GroupMapping, model: string): TokenPinEntry {
  return mapping[model] ?? EMPTY_ENTRY;
}

function entryIsEmpty(entry: TokenPinEntry): boolean {
  return (
    entry.groups.length === 0 &&
    entry.min === undefined &&
    entry.max === undefined &&
    !entry.auto &&
    blockedOf(entry).length === 0
  );
}

function blockedOf(entry: TokenPinEntry): string[] {
  return entry.exclude ?? [];
}

// undefined rather than [] so an entry that blocks nothing serializes without the key.
function withoutGroup(groups: string[], group: string): string[] | undefined {
  const next = groups.filter((g) => g !== group);
  return next.length > 0 ? next : undefined;
}

function entryOverrides(entry: TokenPinEntry): boolean {
  return (
    !entry.auto &&
    (entry.groups.length > 0 ||
      entry.min !== undefined ||
      entry.max !== undefined)
  );
}

type TokenGroupMappingProps = {
  control: Control<TokenFormSchema>;
  mapping: GroupMapping;
  groups: Record<string, UserGroup>;
  models: PricingVendorModel[];
  /**
   * Catalogue price per model, which already includes the cheapest enabled
   * group's ratio. A row's rate is this scaled by its ratio over the cheapest.
   */
  prices: Map<string, { input: number; output: number }>;
};

type GroupOption = {
  group: string;
  provider: string;
  ratio: number | null;
  /** False when every channel behind the group is currently disabled. */
  online: boolean;
  policy?: GroupDataPolicy;
  /**
   * Pinned by this key but absent from the catalogue: the provider left, or is
   * between syncs. Rendered anyway so the owner can untick it -- options come
   * from the live group list, so otherwise the row simply would not exist and
   * the pin could never be removed from the UI.
   */
  missing?: boolean;
};

const DESC_RE = /^(.+?) via (.+?)(?: \((.+)\))?$/;

/**
 * A group label carries the model name the way the group NAME spells it, with
 * dots flattened to dashes, so "claude-sonnet-4.5" arrives as
 * "claude-sonnet-4-5" and never matches the catalogue. No two published models
 * differ only by that, so flattening both sides is unambiguous.
 */
function modelKey(model: string): string {
  return model.toLowerCase().replace(/\./g, "-");
}

// Online first, then cheapest.
function sortOptions(list: GroupOption[]) {
  list.sort(
    (a, b) =>
      Number(b.online) - Number(a.online) ||
      (a.ratio ?? Infinity) - (b.ratio ?? Infinity),
  );
}

function buildModelGroupOptions(
  groups: Record<string, UserGroup>,
  mapping: GroupMapping = {},
): Map<string, GroupOption[]> {
  const byModel = new Map<string, GroupOption[]>();
  for (const [group, info] of Object.entries(groups)) {
    if (group === "auto") continue;
    const match =
      typeof info.desc === "string" ? DESC_RE.exec(info.desc) : null;
    if (!match) continue;
    const option: GroupOption = {
      group,
      provider: match[2],
      ratio: typeof info.ratio === "number" ? info.ratio : null,
      online: info.online !== false,
      policy: info,
    };
    const key = modelKey(match[1]);
    const list = byModel.get(key);
    if (list) list.push(option);
    else byModel.set(key, [option]);
  }
  // Re-add anything the key still pins that the catalogue no longer lists.
  for (const [model, entry] of Object.entries(mapping)) {
    const list = byModel.get(modelKey(model));
    const known = new Set((list ?? []).map((o) => o.group));
    const ghosts = [...entry.groups, ...(entry.exclude ?? [])]
      .filter((group) => !known.has(group))
      .map((group) => ({
        group,
        provider: group,
        ratio: null,
        online: false,
        missing: true,
      }));
    if (ghosts.length === 0) continue;
    if (list) list.push(...ghosts);
    else byModel.set(modelKey(model), ghosts);
  }
  for (const list of byModel.values()) sortOptions(list);
  return byModel;
}

/**
 * A lane's label names the model it was published under, so lanes published as
 * a preview id (gemini-3.1-pro-preview) never reached the base name the catalog
 * lists instead, and the picker showed one 3.1 Pro lane out of fifteen. A
 * preview name the catalog hides serves the same lanes as its base name.
 */
function mergeHiddenPreviewLanes(
  byModel: Map<string, GroupOption[]>,
  catalog: Set<string>,
): void {
  for (const [key, options] of [...byModel]) {
    if (!key.includes("-preview") || catalog.has(key)) continue;
    const base = key.replace("-preview", "");
    if (!catalog.has(base)) continue;
    // A pin on the base name was marked missing before the preview lanes
    // joined, so the real lane replaces its ghost here.
    const real = new Set(options.map((o) => o.group));
    const list = (byModel.get(base) ?? []).filter(
      (o) => !(o.missing && real.has(o.group)),
    );
    const known = new Set(list.map((o) => o.group));
    list.push(...options.filter((o) => !known.has(o.group)));
    sortOptions(list);
    byModel.set(base, list);
  }
}

function ratioLabel(ratio: number | null): string {
  return ratio == null ? "" : `${ratio}x`;
}

/** Trailing zeros hide how cheap the cheapest lanes are, so keep 4 decimals. */
function perMillion(value: number): string {
  return `$${value < 1 ? value.toFixed(4) : value.toFixed(2)}`;
}

// The catalogue price already carries the CHEAPEST enabled group's ratio, so a
// row is that price scaled by its ratio over the cheapest, never by its raw
// ratio. Multiplying by the raw ratio applied the cheapest ratio a second time
// and quoted glm-5.3 at $0.2709/$0.8515 against the $0.051/$0.160 actually
// charged, 5.3125x too high. Deriving the scale here rather than reading a 1x
// sticker keeps it correct for markups too: original_* is only populated when
// the cheapest ratio is a discount.
function priceLabel(
  price: { input: number; output: number } | undefined,
  ratio: number | null,
  cheapestRatio: number | null,
): string {
  if (!price || ratio == null || cheapestRatio == null || cheapestRatio <= 0)
    return "";
  const scale = ratio / cheapestRatio;
  return `${perMillion(price.input * scale)} / ${perMillion(price.output * scale)}`;
}

/**
 * Lowest ratio among ONLINE groups, matching the catalogue price's basis: the
 * gateway derives it from the enabled groups only. Counting offline ones here
 * quoted every lane 2.3% low the moment a cheaper group went dark. Falls back
 * to the full list so a model whose groups are all offline still shows a price.
 */
function cheapestOptionRatio(options: GroupOption[]): number | null {
  let online: number | null = null;
  let any: number | null = null;
  for (const o of options) {
    if (o.ratio == null) continue;
    if (any == null || o.ratio < any) any = o.ratio;
    if (o.online && (online == null || o.ratio < online)) online = o.ratio;
  }
  return online ?? any;
}

// Typing a ratio is the only way to reach a value between two slider steps,
// and the low end is where the steps are coarsest relative to the prices.
function BandNumber(props: {
  value: number | undefined;
  placeholder: string;
  ariaLabel: string;
  onCommit: (next: number | undefined) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (props.value === undefined ? "" : String(props.value));

  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const trimmed = draft.trim();
    if (trimmed === "") return props.onCommit(undefined);
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    props.onCommit(Math.min(parsed, BAND_MAX));
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={shown}
      placeholder={props.placeholder}
      aria-label={props.ariaLabel}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(null);
      }}
      className="focus-visible:ring-ring/50 h-6 w-14 rounded bg-transparent px-1 text-center font-mono text-[11px] outline-none focus-visible:ring-2"
    />
  );
}

function CheckBox(props: { checked: boolean }) {
  return (
    <div
      className={cn(
        "border-primary mr-2 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border",
        props.checked
          ? "bg-primary text-primary-foreground"
          : "opacity-50 [&_svg]:invisible",
      )}
    >
      <CheckIcon className="text-primary-foreground! h-4 w-4" />
    </div>
  );
}

function ModelGroupPanel(props: {
  model: string;
  vendor?: string;
  price?: { input: number; output: number };
  options: GroupOption[];
  entry: TokenPinEntry;
  onChange: (entry: TokenPinEntry) => void;
  onBack: () => void;
}) {
  const t = useTranslations();
  const [search, setSearch] = useState("");
  // Unfiltered: searching must not change what a lane costs.
  const cheapestRatio = cheapestOptionRatio(props.options);
  const query = search.trim().toLowerCase();
  const options = query
    ? props.options.filter(
        (o) =>
          o.provider.toLowerCase().includes(query) ||
          o.group.toLowerCase().includes(query),
      )
    : props.options;
  const selected = props.entry.groups;
  const blocked = blockedOf(props.entry);
  // Purely the stored flag. Deriving it from "nothing is configured" made the
  // toggle impossible to switch off: turning it off cleared the flag, the
  // derivation saw an empty entry and turned it straight back on.
  const isAuto = props.entry.auto === true;
  const hasBand =
    props.entry.min !== undefined || props.entry.max !== undefined;
  const bandLow = props.entry.min ?? 0;
  const bandHigh = props.entry.max ?? BAND_MAX;
  const pinnable = options.filter((o) => !blocked.includes(o.group));
  const allShownSelected =
    pinnable.length > 0 && pinnable.every((o) => selected.includes(o.group));

  // Pinning and blocking exclude each other, so each action clears the other.
  function toggleGroup(group: string) {
    const next = selected.includes(group)
      ? selected.filter((g) => g !== group)
      : [...selected, group];
    props.onChange({
      ...props.entry,
      groups: next,
      exclude: withoutGroup(blocked, group),
      auto: undefined,
    });
  }

  function toggleBlocked(group: string) {
    props.onChange({
      ...props.entry,
      groups: selected.filter((g) => g !== group),
      exclude: blocked.includes(group)
        ? withoutGroup(blocked, group)
        : [...blocked, group],
    });
  }

  function setBand(low: number, high: number) {
    // Typing a bigger number into the left box reads as intent, not as an empty
    // band: order the pair rather than storing min above max, which matches nothing.
    const lo = Math.min(low, high);
    const hi = Math.max(low, high);
    // The top thumb means "and above", so it stores no upper bound at all: a
    // provider that later prices above the ceiling must not be silently
    // excluded by a slider someone parked at the top.
    props.onChange({
      ...props.entry,
      min: lo <= 0 ? undefined : lo,
      max: hi >= BAND_MAX ? undefined : hi,
      auto: undefined,
    });
  }

  return (
    <div>
      <button
        type="button"
        onClick={props.onBack}
        className="hover:bg-accent bg-popover sticky top-0 z-10 flex w-full items-center gap-2 border-b px-3 py-2 text-left"
      >
        <Icon name="arrow-left" className="size-3.5 shrink-0" />
        <VendorIcon vendor={props.vendor ?? props.model} size={14} />
        <span className="min-w-0 flex-1 truncate font-mono text-xs">
          {props.model}
        </span>
      </button>
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div className="min-w-0">
          <div className="text-xs font-medium">{t("TOKEN.FORM.BAND_AUTO")}</div>
          <div className="text-muted-foreground text-[10px]">
            {t("TOKEN.FORM.BAND_AUTO_HINT")}
          </div>
        </div>
        <Switch
          checked={isAuto}
          onCheckedChange={(checked) =>
            props.onChange({ ...props.entry, auto: checked || undefined })
          }
        />
      </div>
      <div className={cn("border-b px-3 py-2", isAuto && "opacity-50")}>
        {/* The two ends are one field: the boxes ARE the readout, so a drag and a
              typed ratio land in the same place instead of being shown twice. */}
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium">
            {t("TOKEN.FORM.BAND_LABEL")}
          </span>
          <div className="border-input bg-background flex items-center rounded border">
            <BandNumber
              value={props.entry.min}
              placeholder="0"
              ariaLabel={t("TOKEN.FORM.BAND_MIN")}
              onCommit={(next) =>
                setBand(next ?? 0, props.entry.max ?? BAND_MAX)
              }
            />
            <span className="text-muted-foreground px-0.5 text-[11px]">-</span>
            <BandNumber
              value={props.entry.max}
              placeholder={`${BAND_MAX}+`}
              ariaLabel={t("TOKEN.FORM.BAND_MAX")}
              onCommit={(next) =>
                setBand(props.entry.min ?? 0, next ?? BAND_MAX)
              }
            />
          </div>
        </div>
        <Slider
          min={0}
          max={BAND_STEPS}
          step={1}
          value={[bandRatioToPos(bandLow), bandRatioToPos(bandHigh)]}
          aria-label={t("TOKEN.FORM.BAND_LABEL")}
          onValueChange={(value) => {
            if (!Array.isArray(value)) return;
            const [low, high] = value;
            setBand(
              roundBand(bandPosToRatio(low)),
              roundBand(bandPosToRatio(high)),
            );
          }}
        />
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-[10px]">
            {hasBand ? "" : t("TOKEN.FORM.BAND_HINT")}
          </span>
          {hasBand && (
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground text-[10px] underline"
              onClick={() =>
                props.onChange({
                  ...props.entry,
                  min: undefined,
                  max: undefined,
                })
              }
            >
              {t("TOKEN.FORM.BAND_CLEAR")}
            </button>
          )}
        </div>
      </div>
      <Command shouldFilter={false}>
        {props.options.length > GROUP_SEARCH_THRESHOLD && (
          <div className="flex items-center border-b pl-3">
            {/* pl-3 matches the row checkboxes: CommandGroup p-1 + CommandItem px-2 */}
            {/* Scoped to what the search shows, so with a filter active this
                  takes a whole vendor's lanes in one click. */}
            <button
              type="button"
              aria-label={t(
                allShownSelected
                  ? "TOKEN.FORM.GROUP_SELECT_NONE"
                  : "TOKEN.FORM.GROUP_SELECT_ALL",
              )}
              title={t(
                allShownSelected
                  ? "TOKEN.FORM.GROUP_SELECT_NONE"
                  : "TOKEN.FORM.GROUP_SELECT_ALL",
              )}
              onClick={() => {
                const shown = pinnable.map((o) => o.group);
                const next = allShownSelected
                  ? selected.filter((g) => !shown.includes(g))
                  : [...new Set([...selected, ...shown])];
                props.onChange({
                  ...props.entry,
                  groups: next,
                  auto: undefined,
                });
              }}
            >
              <CheckBox checked={allShownSelected} />
            </button>
            {/* The primitive wraps the input in a block div, which in this
                  flex row would shrink to the placeholder's width. */}
            <CommandInput
              placeholder={t("TOKEN.FORM.GROUP_SEARCH_PLACEHOLDER")}
              value={search}
              onValueChange={setSearch}
              wrapperClassName="flex-1 pb-1"
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1 border-b px-3 py-1.5 text-[11px]">
          {blocked.length > 0 ? (
            <span className="text-destructive font-medium">
              {t("TOKEN.FORM.GROUP_BLOCKED_COUNT", { count: blocked.length })}
            </span>
          ) : (
            <span className="text-muted-foreground text-[10px]">
              {t("TOKEN.FORM.GROUP_BLOCKED_HINT")}
            </span>
          )}
          {blocked.map((group) => (
            <button
              key={group}
              type="button"
              title={t("TOKEN.FORM.GROUP_UNBLOCK")}
              aria-label={`${t("TOKEN.FORM.GROUP_UNBLOCK")} ${group}`}
              onClick={() => toggleBlocked(group)}
              className="border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 flex max-w-full items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[10px]"
            >
              <span className="truncate">
                {groupDisplayLabel(group, props.model.replace(/:/g, "-"))}
              </span>
              <Icon name="x" className="size-2.5 shrink-0" />
            </button>
          ))}
        </div>
        <CommandList className="max-h-60">
          <CommandEmpty>{t("TOKEN.FORM.GROUP_EMPTY")}</CommandEmpty>
          {selected.length < 2 && options.length > 1 && (
            <p className="text-muted-foreground px-3 pt-2 text-[10px]">
              {t("TOKEN.FORM.GROUP_PICK_HINT")}
            </p>
          )}
          <CommandGroup>
            {options.map((option) => {
              const isBlocked = blocked.includes(option.group);
              const offline = option.online
                ? null
                : t(
                    option.missing
                      ? "TOKEN.FORM.GROUP_MISSING"
                      : "TOKEN.FORM.GROUP_OFFLINE",
                  );
              const price = priceLabel(
                props.price,
                option.ratio,
                cheapestRatio,
              );
              return (
                <CommandItem
                  key={option.group}
                  value={option.group}
                  onSelect={() => toggleGroup(option.group)}
                  className={cn(
                    "[&>svg]:hidden",
                    isBlocked && "bg-destructive/5",
                  )}
                >
                  <span
                    className={cn(
                      "flex min-w-0 flex-1 items-center",
                      !option.online && "opacity-50",
                      (isAuto || isBlocked) && "opacity-50",
                    )}
                  >
                    <CheckBox checked={selected.includes(option.group)} />
                    {/* Same taxonomy as the chat model drawer's UptimeDot:
                      destructive = nothing behind it is serving right now. */}
                    <span
                      className={cn(
                        "mr-1.5 h-2 w-2 shrink-0 rounded-full",
                        option.online ? "bg-success" : "bg-destructive",
                      )}
                      title={offline ?? undefined}
                    />
                    {/* Badges sit under the name: beside it they ate the width
                      on phones and cut every name to its first two letters. */}
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span
                        className={cn(
                          "font-mono text-xs break-all",
                          isBlocked && "line-through",
                        )}
                        title={
                          offline
                            ? `${option.group} - ${offline}`
                            : option.group
                        }
                      >
                        {groupDisplayLabel(
                          option.group,
                          props.model.replace(/:/g, "-"),
                        )}
                      </span>
                      {!option.missing && (
                        <GroupDataPolicyBadges policy={option.policy} />
                      )}
                    </span>
                    <span className="text-muted-foreground ml-auto shrink-0 pl-2 text-right font-mono text-[11px] leading-tight">
                      <span className="block">
                        {option.missing
                          ? t("TOKEN.FORM.GROUP_MISSING_SHORT")
                          : ratioLabel(option.ratio)}
                      </span>
                      {price && (
                        <span className="block opacity-70">{price}</span>
                      )}
                    </span>
                  </span>
                  {/* Blocks apply on auto too, so this stays undimmed. */}
                  <button
                    type="button"
                    aria-pressed={isBlocked}
                    aria-label={t(
                      isBlocked
                        ? "TOKEN.FORM.GROUP_UNBLOCK"
                        : "TOKEN.FORM.GROUP_BLOCK",
                    )}
                    title={t(
                      isBlocked
                        ? "TOKEN.FORM.GROUP_UNBLOCK"
                        : "TOKEN.FORM.GROUP_BLOCK",
                    )}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBlocked(option.group);
                    }}
                    className={cn(
                      "ml-1 flex size-5 shrink-0 items-center justify-center rounded-full border",
                      isBlocked
                        ? "border-destructive bg-destructive text-white"
                        : "text-muted-foreground hover:border-destructive hover:text-destructive",
                    )}
                  >
                    <MinusIcon
                      className={cn("size-3!", isBlocked && "text-white!")}
                    />
                  </button>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </Command>
      {(selected.length > 0 || hasBand) && (
        <FailoverOrder
          model={props.model}
          options={props.options}
          entry={props.entry}
          disabled={isAuto}
          onChange={props.onChange}
        />
      )}
    </div>
  );
}

/**
 * The second list: in what order the picked lanes are tried. "Cheapest first"
 * shows the order routing will use, read-only; "My order" makes it draggable
 * and is stored as order: "custom" with groups in that sequence.
 */
function FailoverOrder(props: {
  model: string;
  options: GroupOption[];
  entry: TokenPinEntry;
  disabled: boolean;
  onChange: (entry: TokenPinEntry) => void;
}) {
  const t = useTranslations();
  const custom = props.entry.order === "custom";
  const byGroup = new Map(props.options.map((o) => [o.group, o]));
  const ratioOf = (group: string) => byGroup.get(group)?.ratio ?? Infinity;
  const byPrice = (groups: string[]) =>
    [...groups].sort((a, b) => ratioOf(a) - ratioOf(b));
  const ordered = custom ? props.entry.groups : byPrice(props.entry.groups);
  const hasBand =
    props.entry.min !== undefined || props.entry.max !== undefined;

  function setCustom(next: boolean) {
    props.onChange({
      ...props.entry,
      // Starting from the order the user already sees keeps the switch a no-op.
      groups: next ? byPrice(props.entry.groups) : props.entry.groups,
      order: next ? "custom" : undefined,
      auto: undefined,
    });
  }

  function remove(group: string) {
    props.onChange({
      ...props.entry,
      groups: props.entry.groups.filter((g) => g !== group),
    });
  }

  const row = (group: string, index: number, handle?: ReactNode) => {
    const option = byGroup.get(group);
    const offline = option && !option.online;
    return (
      <div
        className={cn(
          "bg-background flex items-center gap-1.5 rounded border px-1.5 py-1",
          offline && "opacity-50",
        )}
      >
        <span className="text-muted-foreground w-4 shrink-0 text-right font-mono text-[11px]">
          {index + 1}
        </span>
        {handle}
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            offline ? "bg-destructive" : "bg-success",
          )}
          title={offline ? t("TOKEN.FORM.ORDER_SKIPPED") : undefined}
        />
        <span className="min-w-0 flex-1 truncate font-mono text-xs">
          {groupDisplayLabel(group, props.model.replace(/:/g, "-"))}
        </span>
        <span className="text-muted-foreground shrink-0 font-mono text-[11px]">
          {option?.missing
            ? t("TOKEN.FORM.GROUP_MISSING_SHORT")
            : ratioLabel(option?.ratio ?? null)}
        </span>
        <button
          type="button"
          aria-label={t("TOKEN.FORM.ORDER_REMOVE")}
          title={t("TOKEN.FORM.ORDER_REMOVE")}
          className="text-muted-foreground hover:text-foreground flex size-5 shrink-0 items-center justify-center rounded"
          onClick={() => remove(group)}
        >
          <Icon name="x" className="size-3" />
        </button>
      </div>
    );
  };

  return (
    <div className={cn("border-t px-3 py-2", props.disabled && "opacity-50")}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-xs font-medium">
          {t("TOKEN.FORM.ORDER_LABEL")}
        </span>
        <div className="border-input flex rounded border p-0.5 text-[11px]">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={custom === value}
              onClick={() => setCustom(value)}
              className={cn(
                "rounded px-2 py-0.5",
                custom === value
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(value ? "TOKEN.FORM.ORDER_CUSTOM" : "TOKEN.FORM.ORDER_PRICE")}
            </button>
          ))}
        </div>
      </div>
      <p className="text-muted-foreground mb-1.5 text-[10px]">
        {t(
          custom
            ? "TOKEN.FORM.ORDER_CUSTOM_HINT"
            : "TOKEN.FORM.ORDER_PRICE_HINT",
        )}
      </p>
      {ordered.length > 0 &&
        (custom ? (
          <SortableList
            items={ordered.map((group) => ({ id: group }))}
            onReorder={(groups) =>
              props.onChange({ ...props.entry, groups, auto: undefined })
            }
            renderItem={(item, handle) =>
              row(item.id, ordered.indexOf(item.id), handle)
            }
          />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {ordered.map((group, index) => (
              <li key={group} className="list-none">
                {row(group, index)}
              </li>
            ))}
          </ul>
        ))}
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-[10px]">
          {hasBand ? t("TOKEN.FORM.ORDER_BAND_TAIL") : ""}
        </span>
        {custom && ordered.length > 1 && (
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground shrink-0 text-[10px] underline"
            onClick={() =>
              props.onChange({ ...props.entry, groups: byPrice(ordered) })
            }
          >
            {t("TOKEN.FORM.ORDER_SORT_PRICE")}
          </button>
        )}
      </div>
    </div>
  );
}

// Measures a hidden copy: once collapsed to the count, no chips are left to measure.
function OverridePreview(props: {
  models: { name: string; vendor?: string; pinned: number }[];
}) {
  const t = useTranslations();
  const boxRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(true);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const row = rowRef.current;
    if (!box || !row) return;
    const measure = () => setFits(row.offsetWidth <= box.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const badge = "rounded-sm px-1.5 py-0.5 font-mono text-[10px]";
  const auto = (
    <Badge variant="secondary" className={badge}>
      auto
    </Badge>
  );
  const chips = props.models.map((model) => (
    <Badge key={model.name} variant="secondary" className={cn("gap-1", badge)}>
      {model.vendor && <VendorIcon vendor={model.vendor} size={12} />}
      {model.name}
      {model.pinned > 1 && (
        <span className="opacity-60">({model.pinned})</span>
      )}
    </Badge>
  ));

  return (
    <div
      ref={boxRef}
      className="relative flex w-0 flex-1 gap-1 overflow-hidden"
    >
      <div
        ref={rowRef}
        aria-hidden
        className="invisible absolute flex w-max gap-1"
      >
        {auto}
        {chips}
      </div>
      {auto}
      {fits ? (
        chips
      ) : (
        <Badge className={badge}>
          {t("TOKEN.FORM.GROUP_OVERRIDES_COUNT", {
            count: props.models.length,
          })}
        </Badge>
      )}
    </div>
  );
}

export function TokenGroupMapping(props: TokenGroupMappingProps) {
  const t = useTranslations();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("Text");
  const [openModel, setOpenModel] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Overridden models sort first; taken once per open, so a row never jumps
  // away under the cursor while its providers are being changed.
  const [orderSnapshot, setOrderSnapshot] = useState<Set<string>>(new Set());

  const modelGroups = buildModelGroupOptions(props.groups, props.mapping);
  mergeHiddenPreviewLanes(
    modelGroups,
    new Set(props.models.map((m) => modelKey(m.model_name))),
  );
  const query = search.trim().toLowerCase();

  const overriddenModels = Object.entries(props.mapping)
    .filter(([, entry]) => entryOverrides(entry) || blockedOf(entry).length > 0)
    .map(([model]) => model);

  const overridableModels = props.models.filter((m) =>
    modelGroups.has(modelKey(m.model_name)),
  );
  const TAG_ORDER = ["Text", "Image", "Video"];
  const tags = [...new Set(overridableModels.map((m) => m.tag))].sort(
    (a, b) => {
      const ra = TAG_ORDER.indexOf(a);
      const rb = TAG_ORDER.indexOf(b);
      return (
        (ra === -1 ? TAG_ORDER.length : ra) -
          (rb === -1 ? TAG_ORDER.length : rb) || a.localeCompare(b)
      );
    },
  );

  const activeTag = tags.includes(typeFilter) ? typeFilter : (tags[0] ?? null);

  const visibleModels = overridableModels
    .filter((m) =>
      query ? m.model_name.toLowerCase().includes(query) : m.tag === activeTag,
    )
    .sort((a, b) => {
      const aOv = orderSnapshot.has(a.model_name);
      const bOv = orderSnapshot.has(b.model_name);
      if (aOv !== bOv) return aOv ? -1 : 1;
      return b.release_ts - a.release_ts;
    });

  const [scrollTop, setScrollTop] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const startIdx = Math.max(0, Math.floor(scrollTop / MODEL_ROW_PX) - 10);
  const endIdx = Math.min(
    visibleModels.length,
    Math.ceil((scrollTop + LIST_VIEWPORT_PX) / MODEL_ROW_PX) + 10,
  );
  const windowedModels = visibleModels.slice(startIdx, endIdx);
  const openRow = overridableModels.find((m) => m.model_name === openModel);

  return (
    <FormField
      control={props.control}
      name="group_mapping"
      render={({ field }) => {
        function setModelEntry(model: string, entry: TokenPinEntry) {
          const next: GroupMapping = { ...props.mapping };
          if (entryIsEmpty(entry)) delete next[model];
          else next[model] = entry;
          field.onChange(next);
        }

        return (
          <FormItem>
            <Popover
              open={pickerOpen}
              onOpenChange={(open) => {
                setPickerOpen(open);
                setOpenModel(null);
                if (open) setOrderSnapshot(new Set(Object.keys(props.mapping)));
              }}
            >
              <PopoverTrigger
                render={
                  <FormControl>
                    <Button
                      variant="outline"
                      className="h-auto min-h-9 w-full items-center justify-between gap-2 px-2 py-1.5 font-normal"
                    >
                      <OverridePreview
                        models={overriddenModels.map((name) => ({
                          name,
                          vendor: props.models.find(
                            (m) => m.model_name === name,
                          )?.vendor,
                          pinned: entryOf(props.mapping, name).groups.length,
                        }))}
                      />
                      <Icon
                        name="chevrons-up-down"
                        className="text-muted-foreground h-3.5 w-3.5 shrink-0"
                      />
                    </Button>
                  </FormControl>
                }
              />
              <PopoverContent
                className="max-h-(--available-height) w-(--anchor-width) overflow-y-auto p-0"
                align="start"
              >
                {openRow ? (
                  <ModelGroupPanel
                    model={openRow.model_name}
                    vendor={openRow.vendor}
                    price={props.prices.get(openRow.model_name)}
                    options={
                      modelGroups.get(modelKey(openRow.model_name)) ?? []
                    }
                    entry={entryOf(props.mapping, openRow.model_name)}
                    onChange={(next) => setModelEntry(openRow.model_name, next)}
                    onBack={() => {
                      setOpenModel(null);
                      requestAnimationFrame(() => {
                        if (listRef.current)
                          listRef.current.scrollTop = scrollTop;
                      });
                    }}
                  />
                ) : (
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder={t("TOKEN.FORM.GROUP_MODEL_SEARCH")}
                      value={search}
                      onValueChange={setSearch}
                    />
                    {tags.length > 1 && !query && (
                      <div className="flex gap-1 overflow-x-auto border-b px-2 py-1.5">
                        {tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant={activeTag === tag ? "default" : "outline"}
                            className="cursor-pointer text-[10px]"
                            onClick={() => setTypeFilter(tag)}
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {overriddenModels.length > 0 && (
                      <div className="text-muted-foreground flex items-center justify-between border-b px-3 py-1.5 text-[11px]">
                        <span>
                          {t("TOKEN.FORM.GROUP_OVERRIDES_COUNT", {
                            count: overriddenModels.length,
                          })}
                        </span>
                        <button
                          type="button"
                          className="hover:text-foreground underline"
                          onClick={() => field.onChange({})}
                        >
                          {t("TOKEN.FORM.GROUP_CLEAR_ALL")}
                        </button>
                      </div>
                    )}
                    <CommandList
                      ref={listRef}
                      className="max-h-72"
                      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
                    >
                      <CommandEmpty>{t("TOKEN.FORM.GROUP_EMPTY")}</CommandEmpty>
                      <CommandGroup>
                        {startIdx > 0 && (
                          <div
                            aria-hidden
                            style={{ height: startIdx * MODEL_ROW_PX }}
                          />
                        )}
                        {windowedModels.map((model) => {
                          const entry = entryOf(
                            props.mapping,
                            model.model_name,
                          );
                          const options =
                            modelGroups.get(modelKey(model.model_name)) ?? [];
                          const bandOn =
                            entry.min !== undefined || entry.max !== undefined;
                          const overridden = entryOverrides(entry);
                          const cheapest = options.find((o) =>
                            entry.groups.includes(o.group),
                          );
                          const bandCount = bandOn
                            ? groupsInBand(options, entry).length
                            : 0;
                          return (
                            <CommandItem
                              key={model.model_name}
                              value={model.model_name}
                              onSelect={() => setOpenModel(model.model_name)}
                              className={cn(
                                "h-8.25 [&>svg]:hidden",
                                overridden && "border-primary border-l-2",
                              )}
                            >
                              <VendorIcon vendor={model.vendor} size={14} />
                              <span className="min-w-0 flex-1 truncate font-mono text-xs">
                                {model.model_name}
                              </span>
                              {model.is_free && (
                                <span className="shrink-0 rounded bg-emerald-500/15 px-1 py-0.5 text-[10px] leading-none font-medium text-emerald-700 dark:text-emerald-300">
                                  {t("CHAT.MODEL.FREE_BADGE")}
                                </span>
                              )}
                              {blockedOf(entry).length > 0 && (
                                <span
                                  className="border-destructive/40 bg-destructive/10 text-destructive ml-2 flex shrink-0 items-center gap-0.5 rounded-sm border px-1 py-0.5 font-mono text-[10px] leading-none"
                                  title={t("TOKEN.FORM.GROUP_BLOCKED_COUNT", {
                                    count: blockedOf(entry).length,
                                  })}
                                >
                                  <MinusIcon className="size-2.5!" />
                                  {blockedOf(entry).length}
                                </span>
                              )}
                              {overridden ? (
                                <Badge className="ml-2 shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px]">
                                  {entry.groups.length + bandCount}
                                  {bandOn && " ~"}
                                  {!bandOn &&
                                    cheapest?.ratio != null &&
                                    ` ${ratioLabel(cheapest.ratio)}`}
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-muted-foreground ml-2 shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px]"
                                >
                                  auto
                                </Badge>
                              )}
                              <span className="ml-1 flex shrink-0">
                                <Icon
                                  name="chevron-right"
                                  className="text-muted-foreground h-3.5 w-3.5"
                                />
                              </span>
                            </CommandItem>
                          );
                        })}
                        {endIdx < visibleModels.length && (
                          <div
                            aria-hidden
                            style={{
                              height:
                                (visibleModels.length - endIdx) * MODEL_ROW_PX,
                            }}
                          />
                        )}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                )}
              </PopoverContent>
            </Popover>
          </FormItem>
        );
      }}
    />
  );
}
