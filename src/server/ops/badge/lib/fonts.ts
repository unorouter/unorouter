import { readFileSync } from "fs";
import { scriptFonts } from "ogwrap";
import { join } from "path";

const file = (name: string) =>
  readFileSync(
    join(process.cwd(), "src", "server", "ops", "badge", "fonts", name),
  );

export const fonts = [
  { name: "Space Grotesk", data: file("space-grotesk-400.ttf"), weight: 400 },
  { name: "Space Grotesk", data: file("space-grotesk-700.ttf"), weight: 700 },
  { name: "JetBrains Mono", data: file("jetbrains-mono-700.ttf"), weight: 700 },
];

const noto = (script: string, test: RegExp, extension = "ttf") => ({
  name: `Noto Sans ${script}`,
  test,
  data: () => file(join("fallback", `NotoSans${script}-Regular.${extension}`)),
});

// SC is the broadest Han coverage, so kana and hangul come first.
export const loadFallbacks = scriptFonts([
  noto("JP", /\p{Script=Hiragana}|\p{Script=Katakana}/u, "otf"),
  noto("KR", /\p{Script=Hangul}/u, "otf"),
  noto("SC", /\p{Script=Han}/u, "otf"),
  noto("Arabic", /\p{Script=Arabic}/u),
  noto("Hebrew", /\p{Script=Hebrew}/u),
  noto("Devanagari", /\p{Script=Devanagari}/u),
]);

// Noto's Arabic lines are so tall that they push text off the card.
export const css = "[dir=rtl] { line-height: 1.2 }";
