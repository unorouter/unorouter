// Loaded before Next's server.js in the compiled binary (scripts/compile-server.ts).
// A chunk of another build (rollout, tab open across a deploy) comes from R2, any failure falls through to Next.
import { existsSync } from "node:fs";
import http, { type RequestListener, type ServerOptions } from "node:http";
import { join } from "node:path";

const CHUNK_PATH = /^\/_next\/static\/immutable\/[\w.\-/[\]@~]{1,300}$/;
const LRU_BYTES = 64 * 1024 * 1024;
const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 3000;

type Chunk = { body: Uint8Array; type: string };

function createFallback() {
  const accessKeyId = process.env.R2_CHUNKS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_CHUNKS_SECRET_ACCESS_KEY;
  const endpoint = process.env.R2_CHUNKS_ENDPOINT;
  const bucket = process.env.R2_CHUNKS_BUCKET;
  if (process.env.CHUNK_FALLBACK === "off") return null;
  if (!accessKeyId || !secretAccessKey || !endpoint || !bucket) return null;

  const s3 = new Bun.S3Client({
    accessKeyId,
    secretAccessKey,
    endpoint,
    bucket,
  });
  const capEnv = Number(process.env.CHUNK_FALLBACK_DAILY_READS);
  const cap = Number.isFinite(capEnv) && capEnv >= 0 ? capEnv : 50_000;
  const lru = new Map<string, Chunk>();
  const inflight = new Map<string, Promise<Chunk | null>>();
  let lruBytes = 0;
  let day = "";
  let reads = 0;

  const remember = (key: string, chunk: Chunk) => {
    if (chunk.body.byteLength > LRU_BYTES / 8) return;
    lru.set(key, chunk);
    lruBytes += chunk.body.byteLength;
    for (const [k, v] of lru) {
      if (lruBytes <= LRU_BYTES) break;
      lru.delete(k);
      lruBytes -= v.body.byteLength;
    }
  };

  const read = async (key: string): Promise<Chunk | null> => {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) {
      day = today;
      reads = 0;
    }
    if (reads >= cap) return null;
    if (++reads === cap)
      console.warn(`[chunks] hit the daily cap of ${cap} R2 reads`);
    const res = await fetch(s3.presign(key, { expiresIn: 60 }), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok || Number(res.headers.get("content-length")) > MAX_BYTES) {
      await res.body?.cancel();
      console.log(`[chunks] R2 ${res.status} /${key}`);
      return null;
    }
    const body = new Uint8Array(await res.arrayBuffer());
    if (body.byteLength > MAX_BYTES) return null;
    console.log(`[chunks] R2 200 /${key} ${body.byteLength}B`);
    const chunk = {
      body,
      type: Bun.file(key).type || "application/octet-stream",
    };
    remember(key, chunk);
    return chunk;
  };

  return async (key: string): Promise<Chunk | null> => {
    const hit = lru.get(key);
    if (hit) {
      lru.delete(key);
      lru.set(key, hit);
      return hit;
    }
    const pending =
      inflight.get(key) ?? read(key).finally(() => inflight.delete(key));
    inflight.set(key, pending);
    return pending;
  };
}

const chunkKey = (method = "", url = "") => {
  if (method !== "GET" && method !== "HEAD") return null;
  const path = url.split("?", 1)[0];
  if (!CHUNK_PATH.test(path) || path.endsWith(".map")) return null;
  if (path.includes("..") || path.includes("//")) return null;
  return path.slice(1);
};

const fallback = createFallback();

if (fallback) {
  console.log("[chunks] missing immutable chunks are read from R2");
  const isLocal = (key: string) =>
    existsSync(join(process.cwd(), key.replace("_next/", ".next/")));

  const withFallback =
    (listener: RequestListener): RequestListener =>
    (req, res) => {
      const key = chunkKey(req.method, req.url);
      if (!key || isLocal(key)) return listener(req, res);
      fallback(key)
        .catch((err: unknown) => {
          console.warn("[chunks] fallback failed", err);
          return null;
        })
        .then((chunk) => {
          if (!chunk) return listener(req, res);
          res.writeHead(200, {
            "Content-Type": chunk.type,
            "Cache-Control": "public, max-age=31536000, immutable",
            "Content-Length": chunk.body.byteLength,
          });
          res.end(req.method === "HEAD" ? undefined : chunk.body);
        });
    };

  const createServer = http.createServer;
  function createChunkServer(
    options?: ServerOptions | RequestListener,
    listener?: RequestListener,
  ) {
    if (typeof options === "function")
      return createServer(withFallback(options));
    return createServer(options ?? {}, listener && withFallback(listener));
  }
  Object.assign(http, { createServer: createChunkServer });
}
