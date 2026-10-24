#!/usr/bin/env node
// Downloads Digimon art from jsuk.cloud into public/digimon/<no>.webp.
// The jsuk image filename per Digimon lives in the source data file's
// `i` field (e.g. Agumon = "21.webp"). Skips files that already exist.
// Usage: npm run fetch-digimon-images
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const outDir = resolve(root, "public/digimon");
mkdirSync(outDir, { recursive: true });

const raw = readFileSync(resolve(root, "data/source/digimon/digimon-data.js"), "utf8");
const data = JSON.parse(raw.replace(/^window\.DIGIMON_DATA=/, "").replace(/;\s*$/, ""));
const items = data.mon.map((m) => ({ no: m.no, url: `https://jsuk.cloud/images/${m.i}` }));

async function fetchOne(item, attempt = 1) {
  const dest = resolve(outDir, `${item.no}.webp`);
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
    console.error(`  FAIL ${item.no}: ${e.message}`);
    return "fail";
  }
}

const CONCURRENCY = 10;
const counts = { ok: 0, skip: 0, fail: 0 };
for (let i = 0; i < items.length; i += CONCURRENCY) {
  const batch = await Promise.all(items.slice(i, i + CONCURRENCY).map(fetchOne));
  for (const r of batch) counts[r]++;
  process.stdout.write(`\r[fetch-digimon] ${Math.min(i + CONCURRENCY, items.length)}/${items.length} (ok ${counts.ok}, skip ${counts.skip}, fail ${counts.fail})`);
}
console.log(`\n[fetch-digimon] done: ${JSON.stringify(counts)}`);
