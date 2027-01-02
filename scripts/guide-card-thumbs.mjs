/**
 * 攻略卡片的小圖（v3.37）：列表卡片只畫 300 多 px 寬，卻載 1536×864 的主圖（一張 200–294KB，/guides 一頁光圖就 2.4MB）。
 * 每張主圖另外產 384、768 寬兩張小圖（主圖 1536 的 1/4、1/2），卡片用 srcset 讓瀏覽器照螢幕挑；文章頁的大圖照舊用 hero.webp。
 * 小圖用「對半平均」縮（scripts/box-shrink.mjs）：瀏覽器把 1536 畫成 300 多 px 本來就是先做出 768、384 的版本再微調，
 * 我們存的就是那兩張，畫出來跟原本載主圖一樣；差別只有多壓一次 webp。寬度所以只能是 1536 除以 2 的次方，不能隨便挑。
 *
 * 用法：
 *   node scripts/guide-card-thumbs.mjs            全部主圖掃一遍，缺的、主圖換過的才產；沒有主圖的舊小圖刪掉
 *   node scripts/guide-card-thumbs.mjs --check    只檢查，有缺就列出來、結束碼 1（不寫檔）
 *
 * 輸入：public/assets/guides/<slug>/hero.webp
 * 輸出：public/assets/guide-cards/<slug>.<主圖雜湊前 8 碼>-384.webp、-768.webp
 *   檔名帶主圖的雜湊：主圖重畫，小圖就換檔名，所以放在 /assets/ 底下吃一年長快取（cache-headers.mjs）也不會卡舊圖。
 *   檔名規則跟 src/lib/static-data.ts 的 cardThumbs 同一套（src/lib/__tests__/guide-card-thumbs.test.ts 會對）。
 * 產主圖的兩支腳本（guide-card-heroes.mjs、job-article-images.mjs）存完主圖會自己呼叫 writeCardThumbs；
 * 手動換主圖的話自己跑這支。忘了跑不會壞：那張卡片照舊載大圖，npm test 會提醒。
 * 主站一版最多 19,500 檔（scripts/cf/build.mjs）：一張主圖多 2 檔，現在 100 張＝200 檔。
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boxShrink } from "./box-shrink.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HERO_DIR = path.join(ROOT, "public", "assets", "guides");
const OUT_DIR = path.join(ROOT, "public", "assets", "guide-cards");
/** 主圖寬 1536：對半 2 次＝384、1 次＝768 */
export const HERO_WIDTH = 1536;
export const CARD_WIDTHS = [384, 768];

export const heroHash = file => createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 8);
const thumbName = (slug, hash, width) => `${slug}.${hash}-${width}.webp`;

/** 有主圖的 slug */
export function heroSlugs() {
  if (!fs.existsSync(HERO_DIR)) return [];
  return fs.readdirSync(HERO_DIR).filter(slug => fs.existsSync(path.join(HERO_DIR, slug, "hero.webp"))).sort();
}

/** 這個 slug 現在該有的小圖檔名 */
export function expectedThumbs(slug) {
  const hash = heroHash(path.join(HERO_DIR, slug, "hero.webp"));
  return CARD_WIDTHS.map(width => thumbName(slug, hash, width));
}

/** 產一張主圖的小圖，順手刪掉同一個 slug 的舊小圖。回傳新寫了幾檔 */
export async function writeCardThumbs(slug) {
  const hero = path.join(HERO_DIR, slug, "hero.webp");
  const hash = heroHash(hero);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const keep = new Set(CARD_WIDTHS.map(width => thumbName(slug, hash, width)));
  for (const file of fs.readdirSync(OUT_DIR)) {
    if (file.startsWith(`${slug}.`) && /^\.[0-9a-f]{8}-\d+\.webp$/.test(file.slice(slug.length)) && !keep.has(file)) fs.rmSync(path.join(OUT_DIR, file));
  }
  let written = 0;
  for (const width of CARD_WIDTHS) {
    const out = path.join(OUT_DIR, thumbName(slug, hash, width));
    if (fs.existsSync(out)) continue;
    // 16:9 不裁。品質 76：跟主圖直接縮到手機顯示大小比過，放大看不出差別
    const small = await boxShrink(hero, Math.log2(HERO_WIDTH / width));
    await small.removeAlpha().webp({ quality: 76, effort: 6, smartSubsample: true }).toFile(out);
    written += 1;
  }
  return written;
}

async function main() {
  const check = process.argv.includes("--check");
  const slugs = heroSlugs();
  if (check) {
    const missing = slugs.flatMap(slug => expectedThumbs(slug).filter(file => !fs.existsSync(path.join(OUT_DIR, file))));
    if (missing.length) {
      console.error(`缺 ${missing.length} 張卡片小圖（跑 node scripts/guide-card-thumbs.mjs）：\n  ${missing.join("\n  ")}`);
      process.exit(1);
    }
    console.log(`卡片小圖齊了：${slugs.length} 張主圖 × ${CARD_WIDTHS.length}`);
    return;
  }
  let written = 0;
  for (const slug of slugs) written += await writeCardThumbs(slug);
  // 主圖拿掉了的舊小圖
  const wanted = new Set(slugs.flatMap(expectedThumbs));
  let removed = 0;
  for (const file of fs.existsSync(OUT_DIR) ? fs.readdirSync(OUT_DIR) : []) {
    if (!wanted.has(file)) {
      fs.rmSync(path.join(OUT_DIR, file));
      removed += 1;
    }
  }
  const bytes = [...wanted].reduce((sum, file) => sum + fs.statSync(path.join(OUT_DIR, file)).size, 0);
  console.log(`卡片小圖：${slugs.length} 張主圖，新產 ${written} 檔、刪 ${removed} 檔，共 ${wanted.size} 檔 ${Math.round(bytes / 1024)}KB`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
