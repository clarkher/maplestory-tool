/**
 * Cloudflare 建置：整站靜態輸出到 out/（網頁＋public），道具圖另外放 .cf-items/（給 maplehelper-items Worker），
 * 每頁的分享預覽圖（v2.31）產好放 .cf-og/（給 maplehelper-og Worker）。
 *
 * 用法：APP_ENV=preview|production node scripts/cf/build.mjs（npm run build:cf）
 *   - APP_ENV 寫進程式當環境名稱（練功測速驗收掛勾只在非 production 開），沒給就 preview
 *   - API（src/app/api）在 Cloudflare 由 cf/worker.ts 直接 import 跑，靜態輸出不收：建置時先搬到 .cf-stash/，建完一定搬回來；
 *     上次建到一半被砍、api 還在 .cf-stash/ 的話，開頭先搬回來
 *   - Cloudflare 免費方案一個 Worker 版本最多 20,000 個靜態檔：道具圖（約 1.7 萬張）拆去 .cf-items/、預覽圖（約 3,600 張）拆去 .cf-og/，
 *     任一邊超過 19,500 檔就失敗
 *   - 預覽圖（scripts/og/build-og.mjs）要在道具圖搬走前產：道具頁的預覽圖要用 out/assets/items 的圖
 *   - 快取規則（cache-headers.mjs ＋ /_next/static 長快取）跟安全標頭（v3.37）寫成 out/_headers；不是 production 的再加整站 X-Robots-Tag: noindex
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CACHE_HEADERS, SECURITY_HEADERS } from "../../cache-headers.mjs";
import { buildOgImages } from "../og/build-og.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const API = join(ROOT, "src", "app", "api");
const STASH = join(ROOT, ".cf-stash", "api");
const OUT = join(ROOT, "out");
const ITEMS_OUT = join(ROOT, ".cf-items");
const OG_OUT = join(ROOT, ".cf-og");
export const MAX_FILES = 19_500;

/**
 * Cloudflare 的 _headers 規則：next.config 那份（CACHE_HEADERS）前面再加 /_next/static。
 * 那裡的 js、css、字型檔名都帶內容雜湊，改了就換檔名，可以放心長快取；Vercel 自己會給這條，
 * next.config 的 headers() 不准設 /_next/static，所以只放在這裡。沒有這條時 Cloudflare 預設 max-age=0，回訪每個檔都要回伺服器問。
 */
export const CF_HEADERS = [
  { source: "/_next/static/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
  ...CACHE_HEADERS,
  ...SECURITY_HEADERS,
];

/** 道具圖 Worker（.cf-items/）的規則：只有 /assets、/arena 的快取，加安全標頭（v3.37） */
export const ITEMS_HEADERS = [...CACHE_HEADERS.filter(rule => /^\/(assets|arena)\//.test(rule.source)), ...SECURITY_HEADERS];

/** 預覽圖 Worker（.cf-og/）的規則：預覽圖只給分享、爬蟲抓，內容跟著頁面標題變，快取一天就好；加安全標頭（v3.37） */
export const OG_HEADERS = [{ source: "/og/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] }, ...SECURITY_HEADERS];

/** next.config 的 headers 規則 → Cloudflare _headers。後面的規則要蓋掉前面的同名標頭：Cloudflare 會把多條命中的值串起來，所以先「! 名稱」拿掉 */
export function toHeadersFile(rules, { noindex = false } = {}) {
  const seen = new Set();
  return rules
    .map(rule => {
      // 結尾的 ":path*"（底下全部）跟 ":file"（一段檔名，像 /arena/mob-:file）在 Cloudflare 都寫成 "*"
      const lines = [rule.source.replace(/:(path\*|file)$/, "*")];
      for (const { key, value } of rule.headers) {
        if (seen.has(key)) lines.push(`  ! ${key}`);
        lines.push(`  ${key}: ${value}`);
      }
      for (const { key } of rule.headers) seen.add(key);
      return lines.join("\n");
    })
    .join("\n\n") + "\n" + (noindex ? "\n/*\n  X-Robots-Tag: noindex\n" : "");
}

function countFiles(dir) {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  return n;
}

/** 只留 html 的單獨頁：跟 src/lib/html-only.ts 的 HTML_ONLY_KINDS 同一份（cf/headers.test.ts 會對） */
export const HTML_ONLY_KINDS = ["items", "quests", "npcs"];

/**
 * 道具（v1.54）、任務、NPC（v3.23）的單獨頁只留 html：一頁本來 5 個檔（txt、__next 分段），全留會超過一版 2 萬檔。
 * 連到這些頁的地方都用 components/PageLink（一般連結整頁載入），用不到分段。清單頁自己的 __next 檔不動。回傳處理了幾頁。
 */
export function trimHtmlOnlyPages(outDir, kind) {
  const dir = join(outDir, "db", kind);
  let pages = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.name.endsWith(".html")) continue;
    const id = entry.name.slice(0, -".html".length);
    rmSync(join(dir, id), { recursive: true, force: true });
    rmSync(join(dir, `${id}.txt`), { force: true });
    pages += 1;
  }
  return pages;
}

function restoreApi() {
  if (existsSync(STASH) && !existsSync(API)) renameSync(STASH, API);
}

async function main() {
  restoreApi();
  const env = { ...process.env, CF_STATIC: "1", APP_ENV: process.env.APP_ENV || "preview" };
  mkdirSync(dirname(STASH), { recursive: true });
  renameSync(API, STASH);
  let status;
  try {
    rmSync(OUT, { recursive: true, force: true });
    const npx = process.platform === "win32" ? "npx.cmd" : "npx";
    status = spawnSync(npx, ["next", "build"], { cwd: ROOT, env, stdio: "inherit", shell: process.platform === "win32" }).status;
  } finally {
    restoreApi();
  }
  if (status !== 0) process.exit(status ?? 1);

  for (const kind of HTML_ONLY_KINDS) console.log(`[build:cf] /db/${kind} ${trimHtmlOnlyPages(OUT, kind)} 頁只留 html`);
  const og = await buildOgImages(OUT);
  console.log(`[build:cf] 分享預覽圖 ${og} 張`);
  rmSync(OG_OUT, { recursive: true, force: true });
  mkdirSync(OG_OUT, { recursive: true });
  renameSync(join(OUT, "og"), join(OG_OUT, "og"));
  rmSync(ITEMS_OUT, { recursive: true, force: true });
  mkdirSync(join(ITEMS_OUT, "assets"), { recursive: true });
  renameSync(join(OUT, "assets", "items"), join(ITEMS_OUT, "assets", "items"));
  // 練功場的圖（v3.21）也放道具那支：主站的檔案數快滿了
  renameSync(join(OUT, "arena"), join(ITEMS_OUT, "arena"));
  // 測試機（APP_ENV 不是 production）整站叫搜尋引擎別收，不然 workers.dev 的網址會跟正式網域搶收錄（Vercel 的預覽網址是它自己擋的）
  writeFileSync(join(OUT, "_headers"), toHeadersFile(CF_HEADERS, { noindex: env.APP_ENV !== "production" }));
  writeFileSync(join(ITEMS_OUT, "_headers"), toHeadersFile(ITEMS_HEADERS));
  writeFileSync(join(OG_OUT, "_headers"), toHeadersFile(OG_HEADERS));

  const files = countFiles(OUT);
  const items = countFiles(ITEMS_OUT);
  const ogFiles = countFiles(OG_OUT);
  console.log(`[build:cf] APP_ENV=${env.APP_ENV} out/ ${files} 檔、.cf-items/ ${items} 檔、.cf-og/ ${ogFiles} 檔（上限各 ${MAX_FILES}）`);
  if (files > MAX_FILES || items > MAX_FILES || ogFiles > MAX_FILES) {
    console.error("[build:cf] 靜態檔超過 Cloudflare 免費方案上限（一版 20,000 檔），要再拆");
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
