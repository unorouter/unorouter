#!/usr/bin/env bun
// Uploads this build's immutable chunks to R2, where the pods' fallback in the
// patched next-bun-compile serve.js finds chunks of other builds.
import { error, log } from "console";
import { readdirSync, statSync } from "fs";
import { join, relative } from "path";

const DIR = process.argv[2];
const SHA = process.env.GIT_SHA;
const PREFIX = "_next/static/immutable/";
const MANIFESTS = "manifests/";
const MAX_UPLOADS = 2000;
const MAX_DELETES = 5000;
const MAX_BUCKET_BYTES = 8 * 1024 ** 3;
const KEEP_MS = 30 * 86_400_000;
const CONCURRENCY = 16;

function fail(msg: string): never {
  error(`[chunks] ${msg}`);
  process.exit(1);
}

const env = {
  accessKeyId: process.env.R2_CHUNKS_ACCESS_KEY_ID,
  secretAccessKey: process.env.R2_CHUNKS_SECRET_ACCESS_KEY,
  endpoint: process.env.R2_CHUNKS_ENDPOINT,
  bucket: process.env.R2_CHUNKS_BUCKET,
};
if (!DIR || !SHA || Object.values(env).some((v) => !v)) {
  fail(
    "usage: upload-chunks.ts <dir containing _next>, with GIT_SHA and R2_CHUNKS_* set",
  );
}
const s3 = new Bun.S3Client(env);

const pool = async <T>(items: T[], fn: (item: T) => Promise<unknown>) => {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await fn(items[next++]);
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
};

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );

// Browser source maps stay private (NBC_PRIVATE_SOURCEMAPS).
const local = new Map(
  walk(join(DIR, PREFIX))
    .filter((f) => !f.endsWith(".map"))
    .map((f) => [relative(DIR, f), statSync(f).size]),
);
if (local.size === 0) fail(`no files under ${join(DIR, PREFIX)}`);

const remote = new Map<string, { size: number; modified: number }>();
let token: string | undefined;
do {
  const page = await s3.list({ maxKeys: 1000, continuationToken: token });
  for (const o of page.contents ?? []) {
    remote.set(o.key, {
      size: o.size ?? 0,
      modified: Date.parse(o.lastModified ?? "") || 0,
    });
  }
  token = page.isTruncated ? page.nextContinuationToken : undefined;
} while (token);

const missing: string[] = [];
let newBytes = 0;
for (const [key, size] of local) {
  const have = remote.get(key);
  // Content hashed names must never change bytes.
  if (have && have.size !== size)
    fail(`${key} exists with ${have.size} bytes, build has ${size}`);
  if (!have) {
    missing.push(key);
    newBytes += size;
  }
}
if (missing.length > MAX_UPLOADS)
  fail(`${missing.length} new chunks exceed the cap of ${MAX_UPLOADS}`);
const bucketBytes = [...remote.values()].reduce((sum, o) => sum + o.size, 0);
if (bucketBytes + newBytes > MAX_BUCKET_BYTES) {
  fail(
    `bucket would grow to ${bucketBytes + newBytes} bytes, cap ${MAX_BUCKET_BYTES}`,
  );
}

await pool(missing, (key) => s3.write(key, Bun.file(join(DIR, key))));
await s3.write(`${MANIFESTS}${SHA}.json`, JSON.stringify([...local.keys()]), {
  type: "application/json",
});
log(
  `[chunks] build ${local.size}, uploaded ${missing.length} (${newBytes} bytes), bucket ${remote.size} objects`,
);

const cutoff = Date.now() - KEEP_MS;
const keep = new Set(local.keys());
const oldManifests: string[] = [];
for (const [key, o] of remote) {
  if (!key.startsWith(MANIFESTS) || key === `${MANIFESTS}${SHA}.json`) continue;
  if (o.modified < cutoff) {
    oldManifests.push(key);
    continue;
  }
  const keys: unknown = await s3.file(key).json();
  if (!Array.isArray(keys)) fail(`${key} is not a key list`);
  for (const k of keys) if (typeof k === "string") keep.add(k);
}
// Upload age guards chunks of builds from before the manifests and of a run still in flight.
const stale = [...remote]
  .filter(
    ([key, o]) =>
      key.startsWith(PREFIX) && !keep.has(key) && o.modified < cutoff,
  )
  .map(([key]) => key);
const chunks = stale.slice(0, MAX_DELETES);
const manifests = oldManifests.slice(0, MAX_DELETES - chunks.length);
await pool([...chunks, ...manifests], (key) => s3.delete(key));
log(
  `[chunks] deleted ${chunks.length} of ${stale.length} stale chunks, ${manifests.length} of ${oldManifests.length} old manifests`,
);

declare global {
  var Bun: {
    S3Client: new (opts: typeof env) => {
      list(opts: { maxKeys: number; continuationToken?: string }): Promise<{
        contents?: { key: string; size?: number; lastModified?: string }[];
        isTruncated?: boolean;
        nextContinuationToken?: string;
      }>;
      write(
        key: string,
        data: string | Blob,
        opts?: { type: string },
      ): Promise<number>;
      delete(key: string): Promise<void>;
      file(key: string): { json(): Promise<unknown> };
    };
    file(path: string): Blob;
  };
}
