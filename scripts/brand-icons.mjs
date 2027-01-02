/**
 * 品牌圖減重（v3.37）：每一頁都會載的兩樣——導覽列的楓葉、分頁上的小圖示。畫面看起來不變，只是檔案變小。
 *
 * 用法：node scripts/brand-icons.mjs（楓葉圖重畫、圖示換過之後跑一次；重跑結果一樣）
 *
 * 1. 導覽列楓葉：public/brand-emblem.png（256×256，125KB）畫面上只畫 30×30。
 *    產 public/assets/brand/emblem-128.webp（128×128，近無損，16KB），網址加 ?v=<雜湊> 寫進 src/lib/brand.gen.json，SiteHeader 讀。
 *    128 夠 4 倍螢幕用（30×4＝120）。用「對半平均」縮（scripts/box-shrink.mjs），瀏覽器拿它畫 30px 的結果跟拿 256 原檔畫一樣；
 *    試過直接存 30／60／90 三張剛好大小的（更小，2–11KB），但不管哪種縮法放大看都跟原本差一點（lanczos 明顯變銳利），所以不用。
 *    放 /assets/ 底下吃一年長快取（cache-headers.mjs）；圖換了雜湊就換，不會卡舊圖。
 *    首頁角色列沒選職業時的頭像（60×60）也改用它（v3.46）：3 倍螢幕另外給原尺寸重存的 emblem-256.webp（54KB）。
 *    v3.37 只換了導覽列，第一次來的人首頁等於兩張都載（原檔 125KB＋小圖 17KB），比改之前還多。
 *    原檔 public/brand-emblem.png 留著：影片片頭、驗收腳本都還在用，站上的頁面不再載它。
 * 2. 分頁圖示：src/app/favicon.ico（48／96／144 三張 PNG，Google 要 48 的倍數）、icon.png（192）、apple-icon.png（180）
 *    原本是全彩 PNG，改成 256 色調色盤（跟原圖每個像素最多差 27/255，放大三倍看不出來）：77KB → 27KB、78KB → 25KB、69KB → 23KB。
 *    已經是調色盤的就不動。
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { boxShrink } from "./box-shrink.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EMBLEM = path.join(ROOT, "public", "brand-emblem.png");
const EMBLEM_OUT = path.join(ROOT, "public", "assets", "brand");
const GEN = path.join(ROOT, "src", "lib", "brand.gen.json");
const APP = path.join(ROOT, "src", "app");
/** 導覽列畫 30×30；128＝原檔 256 對半一次，4 倍螢幕（120px）也夠 */
export const EMBLEM_SIZE = 128;
/** 首頁角色列沒選職業時的頭像畫 60×60（v3.46）：1、2 倍螢幕用上面那張 128，3 倍螢幕（要 180px）用原尺寸 256 重新存成 webp 的這張 */
export const EMBLEM_FULL = 256;

const kb = bytes => `${(bytes / 1024).toFixed(1)}KB`;
export const fileVersion = file => createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 8);

async function emblem() {
  fs.mkdirSync(EMBLEM_OUT, { recursive: true });
  const { width } = await sharp(EMBLEM).metadata();
  if (width !== EMBLEM_FULL) throw new Error(`brand-emblem.png 寬 ${width}，這支照 ${EMBLEM_FULL} 寫的`);
  const gen = {};
  for (const [key, size] of [["emblem", EMBLEM_SIZE], ["emblemFull", EMBLEM_FULL]]) {
    const file = path.join(EMBLEM_OUT, `emblem-${size}.webp`);
    // 近無損：每個像素最多差 4/255
    const buffer = await (await boxShrink(EMBLEM, Math.log2(width / size))).webp({ nearLossless: true, quality: 60, effort: 6 }).toBuffer();
    if (!fs.existsSync(file) || !fs.readFileSync(file).equals(buffer)) fs.writeFileSync(file, buffer);
    gen[key] = `/assets/brand/emblem-${size}.webp?v=${fileVersion(file)}`;
    console.log(`楓葉 ${size}px ${kb(buffer.length)}`);
  }
  fs.writeFileSync(GEN, `${JSON.stringify(gen, null, 2)}\n`);
}

/** 全彩 PNG → 256 色調色盤；已經是調色盤、或壓了沒變小就回原檔 */
async function quantize(png) {
  // PNG 檔頭第 25 個位元組是色彩型態，3＝調色盤
  if (png[25] === 3) return png;
  const out = await sharp(png).png({ palette: true, colours: 256, quality: 100, effort: 10, dither: 1 }).toBuffer();
  return out.length < png.length ? out : png;
}

/** favicon.ico 裡的每張 PNG */
export function readIco(ico) {
  const count = ico.readUInt16LE(4);
  return Array.from({ length: count }, (_, i) => {
    const at = 6 + i * 16;
    const size = ico.readUInt32LE(at + 8);
    const offset = ico.readUInt32LE(at + 12);
    return { width: ico[at] || 256, height: ico[at + 1] || 256, png: ico.subarray(offset, offset + size) };
  });
}

function writeIco(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ width, height, png }, i) => {
    const at = 6 + i * 16;
    header[at] = width >= 256 ? 0 : width;
    header[at + 1] = height >= 256 ? 0 : height;
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(image => image.png)]);
}

async function icons() {
  for (const name of ["icon.png", "apple-icon.png"]) {
    const file = path.join(APP, name);
    const before = fs.readFileSync(file);
    const after = await quantize(before);
    if (after !== before) fs.writeFileSync(file, after);
    console.log(`${name} ${kb(before.length)} → ${kb(after.length)}`);
  }
  const file = path.join(APP, "favicon.ico");
  const before = fs.readFileSync(file);
  const images = readIco(before);
  if (images.some(image => image.png.subarray(1, 4).toString() !== "PNG")) throw new Error("favicon.ico 裡有不是 PNG 的圖，這支不會處理");
  const after = writeIco(await Promise.all(images.map(async image => ({ ...image, png: await quantize(image.png) }))));
  if (after.length < before.length) fs.writeFileSync(file, after);
  console.log(`favicon.ico（${images.map(image => image.width).join("／")}）${kb(before.length)} → ${kb(Math.min(before.length, after.length))}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await emblem();
  await icons();
}
