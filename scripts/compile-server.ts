#!/usr/bin/env bun
// Turns `next build` standalone output into one native executable (bun compile).
import { error, log } from "console";
import { spawnSync } from "child_process";
import { cpSync, readdirSync, writeFileSync } from "fs";
import { join, resolve } from "path";

const OUT = resolve(process.argv[2] ?? "server");
const APP = resolve(".next/standalone");

// Browser source maps stay private, GlitchTip gets them from the image.
const notMap = (src: string) => !src.endsWith(".map");
cpSync(".next/static", join(APP, ".next/static"), {
  recursive: true,
  filter: notMap,
});
cpSync("public", join(APP, "public"), { recursive: true });

cpSync("src/server/chunk-fallback.ts", join(APP, "chunk-fallback.ts"));
writeFileSync(
  join(APP, "entry.js"),
  'require("./chunk-fallback.ts");\nrequire("./server.js");\n',
);

// Next loads routes by runtime path, so each one is an entry point. A "**" glob would skip /.well-known.
const routes = readdirSync(join(APP, ".next/server"), {
  recursive: true,
  encoding: "utf8",
})
  .filter((file) => file.endsWith(".js"))
  .map((file) => `.next/server/${file}`);
const assets = [
  ".next",
  "public",
  "src",
  "drizzle",
  "node_modules/@img",
  "node_modules/@takumi-rs",
];
const build = spawnSync(
  process.execPath,
  [
    "compile",
    "./entry.js",
    ...routes,
    ...assets.flatMap((dir) => ["--asset", dir]),
    "--outfile",
    OUT,
  ],
  { cwd: APP, encoding: "utf8", maxBuffer: 1 << 28 },
);
const output = build.stderr;
if (build.status !== 0) {
  error(output);
  process.exit(1);
}
log(
  `[compile] ${OUT}, ${routes.length} server files, ${output.match(/^warn/gm)?.length ?? 0} warnings`,
);
