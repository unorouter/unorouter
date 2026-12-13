// Optional theme fonts. Their @font-face rules are not in the global CSS:
// scripts/build-theme-fonts.ts self-hosts each one as /theme-fonts/<id>.css,
// linked only while a theme (or the font picker) uses it.

type FontKind = "sans" | "mono" | "display";

export type FontOption = {
  id: string;
  label: string;
  // Google Fonts family name, also the font-family the generated CSS declares.
  family: string;
  kinds: FontKind[];
  // Omitted means the variable font with its full weight axis.
  weight?: string | string[];
  accessibility?: boolean;
};

function font(
  id: string,
  label: string,
  family: string,
  kinds: FontKind[],
  extra?: { weight?: string | string[]; accessibility?: true },
): FontOption {
  return { id, label, family, kinds, ...extra };
}

export const THEME_FONT_DIR = "/theme-fonts";

export function themeFontHref(id: string): string {
  return `${THEME_FONT_DIR}/${id}.css`;
}

export const FONT_OPTIONS: FontOption[] = [
  font("inter", "Inter", "Inter", ["sans", "display"]),
  font("geist", "Geist", "Geist", ["sans", "display"]),
  font("manrope", "Manrope", "Manrope", ["sans", "display"]),
  font("plus-jakarta", "Plus Jakarta Sans", "Plus Jakarta Sans", [
    "sans",
    "display",
  ]),
  font("space-grotesk", "Space Grotesk", "Space Grotesk", ["sans", "display"]),
  font("lexend", "Lexend (dyslexia-friendly)", "Lexend", ["sans"], {
    accessibility: true,
  }),
  font(
    "atkinson",
    "Atkinson Hyperlegible (low-vision)",
    "Atkinson Hyperlegible",
    ["sans"],
    { weight: ["400", "700"], accessibility: true },
  ),
  font("source-serif", "Source Serif 4", "Source Serif 4", ["display"]),
  font("geist-mono", "Geist Mono", "Geist Mono", ["mono"]),
  font("jetbrains-mono", "JetBrains Mono", "JetBrains Mono", ["mono"]),
  font("ibm-plex-mono", "IBM Plex Mono", "IBM Plex Mono", ["mono"], {
    weight: ["400", "500", "700"],
  }),
  font("roboto-mono", "Roboto Mono", "Roboto Mono", ["mono"]),
  font("crafty-girls", "Crafty Girls", "Crafty Girls", ["display"], {
    weight: "400",
  }),
  font("borel", "Borel", "Borel", ["display"], { weight: "400" }),
  font("mali", "Mali", "Mali", ["display"], { weight: "400" }),
  font("bonbon", "Bonbon", "Bonbon", ["display"], { weight: "400" }),
  font("birthstone", "Birthstone", "Birthstone", ["display"], {
    weight: "400",
  }),
  font("pacifico", "Pacifico", "Pacifico", ["display"], { weight: "400" }),
  font("kalam", "Kalam", "Kalam", ["display"], { weight: "400" }),
  font("hubballi", "Hubballi", "Hubballi", ["sans", "display"], {
    weight: "400",
  }),
  font("coming-soon", "Coming Soon", "Coming Soon", ["display"], {
    weight: "400",
  }),
  font("bad-script", "Bad Script", "Bad Script", ["display"], {
    weight: "400",
  }),
  font("bellota", "Bellota", "Bellota", ["display"], { weight: "400" }),
  font("sofia", "Sofia", "Sofia", ["display"], { weight: "400" }),
  font("fleur-de-leah", "Fleur De Leah", "Fleur De Leah", ["display"], {
    weight: "400",
  }),
  font("ruluko", "Ruluko", "Ruluko", ["sans", "display"], { weight: "400" }),
  font("edu-sa-beginner", "Edu SA Beginner", "Edu SA Beginner", ["display"]),
  font(
    "edu-nsw-act-foundation",
    "Edu NSW ACT Foundation",
    "Edu NSW ACT Foundation",
    ["display"],
  ),
  font("playwrite-hu", "Playwrite HU", "Playwrite HU", ["display"], {
    weight: "400",
  }),
  font("handlee", "Handlee", "Handlee", ["display"], { weight: "400" }),
  font("patrick-hand", "Patrick Hand", "Patrick Hand", ["display"], {
    weight: "400",
  }),
  font("cookie", "Cookie", "Cookie", ["display"], { weight: "400" }),
  font(
    "playwrite-de-grund",
    "Playwrite DE Grund",
    "Playwrite DE Grund",
    ["display"],
    { weight: "400" },
  ),
  font("caveat", "Caveat", "Caveat", ["display"]),
  font(
    "playwrite-us-modern",
    "Playwrite US Modern",
    "Playwrite US Modern",
    ["display"],
    { weight: "400" },
  ),
  font("gabriela", "Gabriela", "Gabriela", ["sans", "display"], {
    weight: "400",
  }),
  font("kurale", "Kurale", "Kurale", ["sans", "display"], { weight: "400" }),
  font("ibarra-real-nova", "Ibarra Real Nova", "Ibarra Real Nova", [
    "sans",
    "display",
  ]),
  font(
    "scheherazade-new",
    "Scheherazade New",
    "Scheherazade New",
    ["sans", "display"],
    { weight: "400" },
  ),
  font("cormorant-garamond", "Cormorant Garamond", "Cormorant Garamond", [
    "sans",
    "display",
  ]),
  font("cormorant", "Cormorant", "Cormorant", ["sans", "display"]),
  font("amiri", "Amiri", "Amiri", ["sans", "display"], { weight: "400" }),
  font("metal", "Metal", "Metal", ["display"], { weight: "400" }),
  font("cormorant-infant", "Cormorant Infant", "Cormorant Infant", [
    "sans",
    "display",
  ]),
  font(
    "cormorant-upright",
    "Cormorant Upright",
    "Cormorant Upright",
    ["sans", "display"],
    { weight: "400" },
  ),
  font("forum", "Forum", "Forum", ["display"], { weight: "400" }),
  font("suranna", "Suranna", "Suranna", ["sans", "display"], { weight: "400" }),
  font("simonetta", "Simonetta", "Simonetta", ["display"], { weight: "400" }),
  font("fira-code", "Fira Code", "Fira Code", ["mono"]),
  font("source-code-pro", "Source Code Pro", "Source Code Pro", ["mono"]),
  font("space-mono", "Space Mono", "Space Mono", ["mono"], { weight: "400" }),
  font("inconsolata", "Inconsolata", "Inconsolata", ["mono"]),
  font("ubuntu-sans-mono", "Ubuntu Sans Mono", "Ubuntu Sans Mono", ["mono"]),
  font("victor-mono", "Victor Mono", "Victor Mono", ["mono"]),
  font("martian-mono", "Martian Mono", "Martian Mono", ["mono"]),
  font("azeret-mono", "Azeret Mono", "Azeret Mono", ["mono"]),
  font("red-hat-mono", "Red Hat Mono", "Red Hat Mono", ["mono"]),
  font("spline-sans-mono", "Spline Sans Mono", "Spline Sans Mono", ["mono"]),
  font("fragment-mono", "Fragment Mono", "Fragment Mono", ["mono"], {
    weight: "400",
  }),
  font("kode-mono", "Kode Mono", "Kode Mono", ["mono"]),
  font("dm-mono", "DM Mono", "DM Mono", ["mono"], { weight: "400" }),
  font("anonymous-pro", "Anonymous Pro", "Anonymous Pro", ["mono"], {
    weight: "400",
  }),
  font("cousine", "Cousine", "Cousine", ["mono"], { weight: "400" }),
  font("pt-mono", "PT Mono", "PT Mono", ["mono"], { weight: "400" }),
  font("share-tech-mono", "Share Tech Mono", "Share Tech Mono", ["mono"], {
    weight: "400",
  }),
  font("nova-mono", "Nova Mono", "Nova Mono", ["mono"], { weight: "400" }),
  font("syne-mono", "Syne Mono", "Syne Mono", ["mono"], { weight: "400" }),
  font(
    "major-mono-display",
    "Major Mono Display",
    "Major Mono Display",
    ["mono"],
    { weight: "400" },
  ),
  font("xanh-mono", "Xanh Mono", "Xanh Mono", ["mono"], { weight: "400" }),
  font("lekton", "Lekton", "Lekton", ["mono"], { weight: "400" }),
  font("oxygen-mono", "Oxygen Mono", "Oxygen Mono", ["mono"], {
    weight: "400",
  }),
  font("courier-prime", "Courier Prime", "Courier Prime", ["mono"], {
    weight: "400",
  }),
  font("overpass-mono", "Overpass Mono", "Overpass Mono", ["mono"]),
  font("chivo-mono", "Chivo Mono", "Chivo Mono", ["mono"]),
];
