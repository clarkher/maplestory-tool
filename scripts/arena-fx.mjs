/**
 * 練功場的技能特效圖：每一招的「出手」「打中」「飛出去的東西」拼成一張 public/arena/fx-<技能>.webp，
 * 每段幾格、多大、腳底在哪、每格多久寫進 src/lib/arena/fx.gen.json。圖是舊版國際服（GMS 83）同一招的，跟怪物、地圖同一個來源。
 *
 * 用法：node scripts/arena-fx.mjs [輸出圖的資料夾] [輸出 json]
 * 練功場多開技能時：把編號加進 SKILLS 再跑一次（src/lib/arena/__tests__/fx.test.ts 會擋漏掉的）。
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const OUT = process.argv[2] ?? "public/arena";
const JSON_OUT = process.argv[3] ?? "src/lib/arena/fx.gen.json";
const CACHE = path.join(os.tmpdir(), "arena-fx-cache");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const SKILLS = [
  1001004, 1001005, 1111008, 1311001, 1311002, 1311003, 1311004, 1311005, 1311006,
  2001004, 2001005, 2101004, 2101005, 2111002, 2111006, 2201004, 2201005, 2211002, 2211003, 2211006, 2301002, 2301005, 2311004,
  3001004, 3001005, 3101003, 3101005, 3111003, 3111004, 3111006, 3201003, 3201005, 3211003, 3211004, 3211006,
  4001334, 4001344, 4101005, 4111005, 4201004, 4201005, 4211002,
];

async function skill(id, attempt = 0) {
  const file = path.join(CACHE, `${id}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  try {
    const response = await fetch(`https://maplestory.io/api/GMS/83/job/skill/${id}`, { signal: AbortSignal.timeout(50_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    fs.writeFileSync(file, text);
    return JSON.parse(text);
  } catch (error) {
    if (attempt >= 2) throw new Error(`技能 ${id}：${error.message}`);
    return skill(id, attempt + 1);
  }
}

/** 一段動畫：每格翻成面向右、對齊原點，算出共用的格子大小 */
async function act(book) {
  const cells = await Promise.all((book?.frames ?? []).filter(frame => frame.image).map(async frame => {
    const { data, info } = await sharp(Buffer.from(frame.image, "base64")).ensureAlpha().flop().png().toBuffer({ resolveWithObject: true });
    const origin = frame.originOrZero ?? frame.origin ?? { x: 0, y: 0 };
    return { data, w: info.width, h: info.height, ax: info.width - origin.x, ay: origin.y, ms: frame.delay || 100 };
  }));
  // 1×1 的空白格是原始資料拿來等時間的，全部都是就當沒有這段
  if (!cells.some(cell => cell.w > 4 && cell.h > 4)) return null;
  const left = Math.max(...cells.map(cell => cell.ax)), right = Math.max(...cells.map(cell => cell.w - cell.ax));
  const up = Math.max(...cells.map(cell => cell.ay)), down = Math.max(...cells.map(cell => cell.h - cell.ay));
  return { cells, left, up, w: Math.ceil(left + right), h: Math.ceil(up + down) };
}

async function build(id) {
  const data = await skill(id);
  const acts = { effect: await act(data.effect?.[0]), hit: await act(data.hit?.[0]), ball: await act(data.ball?.[0]) };
  const layers = [], info = {};
  let y = 0, width = 0;
  for (const [name, found] of Object.entries(acts)) {
    if (!found) continue;
    found.cells.forEach((cell, i) => layers.push({ input: cell.data, left: Math.round(i * found.w + found.left - cell.ax), top: Math.round(y + found.up - cell.ay) }));
    info[name] = { y, w: found.w, h: found.h, ax: Math.round(found.left), ay: Math.round(found.up), ms: found.cells.map(cell => cell.ms) };
    width = Math.max(width, found.w * found.cells.length);
    y += found.h;
  }
  if (!layers.length) return null;
  await sharp({ create: { width, height: y, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).webp({ quality: 86, alphaQuality: 90, effort: 5 }).toFile(path.join(OUT, `fx-${id}.webp`));
  info.v = createHash("sha1").update(fs.readFileSync(path.join(OUT, `fx-${id}.webp`))).digest("hex").slice(0, 8);
  return [id, info];
}

const queue = [...SKILLS], found = [];
await Promise.all([0, 1, 2].map(async () => {
  for (let id; (id = queue.shift()); ) found.push(await build(id));
}));
const table = Object.fromEntries(found.filter(Boolean).sort((a, b) => a[0] - b[0]));
fs.writeFileSync(JSON_OUT, `${JSON.stringify(table)}\n`);
const sizes = Object.keys(table).map(id => fs.statSync(path.join(OUT, `fx-${id}.webp`)).size);
console.log(`${sizes.length} 招有特效圖，共 ${Math.round(sizes.reduce((a, b) => a + b, 0) / 1024)} KB，最大 ${Math.round(Math.max(...sizes) / 1024)} KB`);
