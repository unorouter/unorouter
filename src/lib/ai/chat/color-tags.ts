// Roleplay cards ask models for coloured dialogue in several made up dialects:
// <color: blue>, <color=#3b82f6>, <blue>, <blue:shout>, and the bracketless
// blue::shout. They all become one span the sanitizer can validate, so the
// colour is a fixed palette entry or a bare hex code and nothing else gets in.
export const COLOR_CLASS: Record<string, string> = {
  red: "text-red-600 dark:text-red-400",
  orange: "text-orange-600 dark:text-orange-400",
  amber: "text-amber-600 dark:text-amber-400",
  gold: "text-amber-500 dark:text-amber-300",
  yellow: "text-yellow-600 dark:text-yellow-300",
  lime: "text-lime-600 dark:text-lime-400",
  green: "text-green-600 dark:text-green-400",
  emerald: "text-emerald-600 dark:text-emerald-400",
  teal: "text-teal-600 dark:text-teal-400",
  cyan: "text-cyan-600 dark:text-cyan-400",
  sky: "text-sky-600 dark:text-sky-400",
  blue: "text-blue-600 dark:text-blue-400",
  indigo: "text-indigo-600 dark:text-indigo-400",
  violet: "text-violet-600 dark:text-violet-400",
  purple: "text-purple-600 dark:text-purple-400",
  fuchsia: "text-fuchsia-600 dark:text-fuchsia-400",
  magenta: "text-fuchsia-600 dark:text-fuchsia-400",
  pink: "text-pink-600 dark:text-pink-400",
  rose: "text-rose-600 dark:text-rose-400",
  brown: "text-amber-800 dark:text-amber-600",
  gray: "text-zinc-500 dark:text-zinc-400",
  grey: "text-zinc-500 dark:text-zinc-400",
  silver: "text-zinc-400 dark:text-zinc-300",
  white: "text-zinc-400 dark:text-white",
  black: "text-zinc-900 dark:text-zinc-300",
};

// Every other CSS colour name, rendered as the exact colour rather than a
// tuned shade, so a card asking for salmon or navy still gets it.
const CSS_COLORS = [
  "aliceblue",
  "antiquewhite",
  "aqua",
  "aquamarine",
  "azure",
  "beige",
  "bisque",
  "blanchedalmond",
  "blueviolet",
  "burlywood",
  "cadetblue",
  "chartreuse",
  "chocolate",
  "coral",
  "cornflowerblue",
  "cornsilk",
  "crimson",
  "darkblue",
  "darkcyan",
  "darkgoldenrod",
  "darkgray",
  "darkgreen",
  "darkgrey",
  "darkkhaki",
  "darkmagenta",
  "darkolivegreen",
  "darkorange",
  "darkorchid",
  "darkred",
  "darksalmon",
  "darkseagreen",
  "darkslateblue",
  "darkslategray",
  "darkslategrey",
  "darkturquoise",
  "darkviolet",
  "deeppink",
  "deepskyblue",
  "dimgray",
  "dimgrey",
  "dodgerblue",
  "firebrick",
  "floralwhite",
  "forestgreen",
  "gainsboro",
  "ghostwhite",
  "goldenrod",
  "greenyellow",
  "honeydew",
  "hotpink",
  "indianred",
  "ivory",
  "khaki",
  "lavender",
  "lavenderblush",
  "lawngreen",
  "lemonchiffon",
  "lightblue",
  "lightcoral",
  "lightcyan",
  "lightgoldenrodyellow",
  "lightgray",
  "lightgreen",
  "lightgrey",
  "lightpink",
  "lightsalmon",
  "lightseagreen",
  "lightskyblue",
  "lightslategray",
  "lightslategrey",
  "lightsteelblue",
  "lightyellow",
  "limegreen",
  "linen",
  "maroon",
  "mediumaquamarine",
  "mediumblue",
  "mediumorchid",
  "mediumpurple",
  "mediumseagreen",
  "mediumslateblue",
  "mediumspringgreen",
  "mediumturquoise",
  "mediumvioletred",
  "midnightblue",
  "mintcream",
  "mistyrose",
  "moccasin",
  "navajowhite",
  "navy",
  "oldlace",
  "olive",
  "olivedrab",
  "orangered",
  "orchid",
  "palegoldenrod",
  "palegreen",
  "paleturquoise",
  "palevioletred",
  "papayawhip",
  "peachpuff",
  "peru",
  "plum",
  "powderblue",
  "rebeccapurple",
  "rosybrown",
  "royalblue",
  "saddlebrown",
  "salmon",
  "sandybrown",
  "seagreen",
  "seashell",
  "sienna",
  "skyblue",
  "slateblue",
  "slategray",
  "slategrey",
  "snow",
  "springgreen",
  "steelblue",
  "tan",
  "thistle",
  "tomato",
  "turquoise",
  "wheat",
  "whitesmoke",
  "yellowgreen",
];

export const STYLE_CLASS: Record<string, string> = {
  shout: "font-bold",
  bold: "font-bold",
  whisper: "text-[0.9em] italic opacity-80",
  italic: "italic",
};

const NAMES = [...Object.keys(COLOR_CLASS), ...CSS_COLORS]
  .sort((a, b) => b.length - a.length)
  .join("|");
const STYLES = Object.keys(STYLE_CLASS).join("|");
const HEX = "#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?";

export const COLOR_VALUE_RE = new RegExp(`^(?:${NAMES}|${HEX})$`, "i");
export const STYLE_VALUE_RE = new RegExp(`^(?:${STYLES})$`, "i");

const COLOR_OPEN_RE = new RegExp(
  `<color\\s*[:=]\\s*["']?(${NAMES}|${HEX})["']?(?:\\s*:\\s*(\\w+))?\\s*>`,
  "gi",
);
const FONT_OPEN_RE = new RegExp(
  `<font\\s[^<>]*?\\bcolor\\s*=\\s*["']?\\s*(${NAMES}|${HEX})\\s*(?:["'][^<>]*|\\s[^<>]*)?>`,
  "gi",
);
const FONT_REST_RE = /<font(?:\s[^<>]*)?>/gi;
const NAMED_OPEN_RE = new RegExp(`<(${NAMES})(?:\\s*:\\s*(\\w+))?\\s*>`, "gi");
const BARE_OPEN_RE = new RegExp(`(^|[\\s(])(${NAMES})::(\\w+)\\b`, "gim");
const CLOSE_RE = new RegExp(`</(?:color|font|${NAMES})\\s*>`, "gi");

function open(color: string, style?: string): string {
  const s =
    style && STYLE_VALUE_RE.test(style)
      ? ` data-rp-style="${style.toLowerCase()}"`
      : "";
  return `<span data-rp-color="${color.toLowerCase()}"${s}>`;
}

export function convertColorTags(chunk: string): string {
  if (!chunk.includes("<") && !chunk.includes("::")) return chunk;
  return chunk
    .replace(COLOR_OPEN_RE, (_m, color: string, style?: string) =>
      open(color, style),
    )
    .replace(FONT_OPEN_RE, (_m, color: string) => open(color))
    .replace(FONT_REST_RE, "<span>")
    .replace(NAMED_OPEN_RE, (_m, color: string, style?: string) =>
      open(color, style),
    )
    .replace(
      BARE_OPEN_RE,
      (_m, lead: string, color: string, style: string) =>
        `${lead}${open(color, style)}`,
    )
    .replace(CLOSE_RE, "</span>");
}

// The one attribute shape escapeUnknownTags lets through on an allowed tag.
export const COLOR_SPAN_ATTRS_RE =
  /^\s+data-rp-color="[#\w]+"(?:\s+data-rp-style="\w+")?$/;
