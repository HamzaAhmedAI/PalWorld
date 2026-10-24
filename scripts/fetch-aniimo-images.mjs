#!/usr/bin/env node
// Downloads Aniimo full-body art from the beskor CDN (aniimo.gg's
// datamined art) into public/aniimo/<slug>.webp, using the manifest
// written by scripts/build-aniimo.mjs. Skips files that already exist.
// Usage: npm run fetch-aniimo-images
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const outDir = resolve(root, "public/aniimo");
mkdirSync(outDir, { recursive: true });

const manifest = JSON.parse(
  readFileSync(resolve(root, "data/aniimo-images.json"), "utf8"),
);

async function fetchOne(item, attempt = 1) {
  const dest = resolve(outDir, `${item.slug}.webp`);
  if (existsSync(dest) && readFileSync(dest).length > 1000) return "skip";
  try {
    const res = await fetch(item.url, {
      headers: { "User-Agent": "PalBreed.AI image fetcher (fan tool)" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1000) throw new Error(`suspicious size ${buf.length}`);
    writeFileSync(dest, buf);
    return "ok";
  } catch (e) {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 500 * attempt));
      return fetchOne(item, attempt + 1);
    }
    console.error(`  FAIL ${item.slug}: ${e.message}`);
    return "fail";
  }
}

const CONCURRENCY = 10;
const counts = { ok: 0, skip: 0, fail: 0 };
for (let i = 0; i < manifest.length; i += CONCURRENCY) {
  const batch = await Promise.all(manifest.slice(i, i + CONCURRENCY).map(fetchOne));
  for (const r of batch) counts[r]++;
  process.stdout.write(`\r[fetch-aniimo] ${Math.min(i + CONCURRENCY, manifest.length)}/${manifest.length} (ok ${counts.ok}, skip ${counts.skip}, fail ${counts.fail})`);
}
console.log(`\n[fetch-aniimo] done: ${JSON.stringify(counts)}`);
