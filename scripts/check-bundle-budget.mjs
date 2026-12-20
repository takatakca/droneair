#!/usr/bin/env node
import { readdir, readFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import path from "node:path";

const assetsDir = path.resolve(".output/public/assets");
const files = await readdir(assetsDir);

async function largestGzip(prefix) {
  const candidates = files.filter((name) => name.startsWith(prefix) && name.endsWith(".js"));
  if (!candidates.length) throw new Error(`No client asset found for prefix ${prefix}`);
  const measured = await Promise.all(
    candidates.map(async (name) => ({
      name,
      gzipKb: gzipSync(await readFile(path.join(assetsDir, name))).byteLength / 1024,
    })),
  );
  return measured.sort((a, b) => b.gzipKb - a.gzipKb)[0];
}

const budgets = [
  { prefix: "index-", maxKb: 115 },
  { prefix: "client-", maxKb: 58 },
];

let failed = false;
for (const budget of budgets) {
  const asset = await largestGzip(budget.prefix);
  const ok = asset.gzipKb <= budget.maxKb;
  console.log(`${ok ? "PASS" : "FAIL"} ${asset.name}: ${asset.gzipKb.toFixed(2)} kB gzip (budget ${budget.maxKb} kB)`);
  failed ||= !ok;
}

const logoBytes = (await stat(path.resolve("public/favicon.png"))).size;
const logoKb = logoBytes / 1024;
const logoOk = logoKb < 100;
console.log(`${logoOk ? "PASS" : "FAIL"} served logo /favicon.png: ${logoKb.toFixed(2)} kB (budget <100 kB)`);
failed ||= !logoOk;

if (failed) process.exit(1);
