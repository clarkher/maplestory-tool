/**
 * v3.37 手機慢網路減重：畫面不變，只讓每頁少載東西。
 *  - 導覽列楓葉：30×30 的圖不再載 256×256 原檔（125KB），改載 128×128 的（16KB）
 *  - 攻略卡片：列表只畫 300 多 px 寬，用 384／768 寬的小圖（scripts/guide-card-thumbs.mjs），文章頁照舊用主圖
 *  - 小圖都用「對半平均」縮（scripts/box-shrink.mjs）：跟瀏覽器把大圖畫小的做法一樣，畫出來才跟原本一樣
 *  - 影片封面：第一屏看得到的不 lazy，第一張優先載；其他照舊 lazy
 *  - 分頁圖示：256 色調色盤
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GuidesHub } from "@/app/guides/GuidesHub";
import { ReadNext } from "@/components/GuideRelated";
import { MainGrid, ShortsRow } from "@/components/VideoLists";
import brand from "@/lib/brand.gen.json";
import { cardSrcSet, type GuideCard } from "@/lib/guide-catalog";
import { cardThumbs, staticGuideCards } from "@/lib/static-data";
import { visibleEpisodes } from "@/lib/videos";
import sharp from "sharp";
import { boxShrink } from "../../../scripts/box-shrink.mjs";
import { CARD_WIDTHS, expectedThumbs, heroSlugs } from "../../../scripts/guide-card-thumbs.mjs";
import { EMBLEM_FULL, EMBLEM_SIZE, readIco } from "../../../scripts/brand-icons.mjs";

vi.mock("next/navigation", () => ({ usePathname: () => "/guides" }));

const PUBLIC = path.join(process.cwd(), "public");
const sha = (file: string) => createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 8);
const imgs = (html: string) => html.match(/<img[^>]*>/g) ?? [];

describe("導覽列楓葉（v3.37）", () => {
  it("128×128 一張（4 倍螢幕 120px 也夠），檔案在、網址的 ?v 是內容雜湊（放一年長快取，圖換了網址要跟著換），20KB 內（原檔 125KB）", async () => {
    const [file, version] = brand.emblem.split("?v=");
    expect(file).toBe(`/assets/brand/emblem-${EMBLEM_SIZE}.webp`);
    expect(version, `${file} 換過了：跑 node scripts/brand-icons.mjs`).toBe(sha(path.join(PUBLIC, file)));
    expect(fs.statSync(path.join(PUBLIC, file)).size).toBeLessThan(20 * 1024);
    const meta = await sharp(path.join(PUBLIC, file)).metadata();
    expect([meta.width, meta.height, meta.hasAlpha]).toEqual([128, 128, true]);
  });

  it("小圖是原檔對半平均出來的（畫到畫面上每個像素最多差 4/255）：楓葉重畫後沒重產會擋", async () => {
    const want = await (await boxShrink(path.join(PUBLIC, "brand-emblem.png"), 1)).raw().toBuffer();
    const have = await sharp(path.join(PUBLIC, brand.emblem.split("?")[0])).ensureAlpha().raw().toBuffer();
    expect(have.length).toBe(want.length);
    let worst = 0;
    // 比畫到畫面上的樣子：顏色先乘透明度（幾乎透明的邊緣像素，顏色差再多也看不到）
    for (let i = 0; i < want.length; i += 4) {
      worst = Math.max(worst, Math.abs(want[i + 3] - have[i + 3]));
      for (const c of [0, 1, 2]) worst = Math.max(worst, Math.abs(want[i + c] * want[i + 3] - have[i + c] * have[i + 3]) / 255);
    }
    expect(worst).toBeLessThanOrEqual(4);
  });

  it("對半平均：2×2 平均成 1 個像素；有透明的先乘透明度再平均，透明像素的顏色不滲進來", async () => {
    const px = Buffer.from([255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 0, 9, 9, 9, 0]); // 紅、藍不透明，另外兩個全透明
    const out = await (await boxShrink(await sharp(px, { raw: { width: 2, height: 2, channels: 4 } }).png().toBuffer(), 1)).raw().toBuffer();
    expect([...out]).toEqual([128, 0, 128, 128]);
    await expect(boxShrink(await sharp(px, { raw: { width: 2, height: 2, channels: 4 } }).png().toBuffer(), 2)).rejects.toThrow("不能對半");
  });

  it("導覽列不再載 256×256 的原檔；尺寸照舊 30×30", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src", "components", "SiteHeader.tsx"), "utf8");
    expect(source).not.toContain('"/brand-emblem.png"');
    expect(source).toContain("src={brand.emblem}");
    expect(source).toMatch(/width=\{30\}\s+height=\{30\}/);
    expect(source).toContain('className="size-[30px] shrink-0"');
    // 原檔留著：影片片頭、驗收腳本還在用
    expect(fs.existsSync(path.join(PUBLIC, "brand-emblem.png"))).toBe(true);
  });

  // v3.37 只換了導覽列，首頁角色列「還沒選職業」的頭像還在載原檔：第一次來的人首頁兩張都抓（125KB＋17KB），比改之前還多 17KB
  it("v3.46 站上沒有任何頁面再載 256×256 的原檔（125KB）", () => {
    const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "__tests__" ? [] : walk(file);
      return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [file] : [];
    });
    const users = walk(path.join(process.cwd(), "src")).filter(file => fs.readFileSync(file, "utf8").includes("brand-emblem.png"));
    expect(users.map(file => path.relative(process.cwd(), file))).toEqual([]);
  });

  it("v3.46 首頁角色列沒選職業的頭像（60×60）：1、2 倍螢幕用導覽列那張 128，3 倍螢幕用 256 的 webp；選了職業照舊畫職業頭像", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src", "components", "route", "CharacterBar.tsx"), "utf8");
    expect(source).toContain("srcSet={`${brand.emblem} 128w, ${brand.emblemFull} 256w`}");
    expect(source).toContain('sizes="60px"');
    expect(source).toContain("<Image src={avatar}");
    // 兩種頭像大小、樣式一樣，換來換去版面不動
    expect(source.match(/className="size-\[60px\] shrink-0 rounded-full drop-shadow-sm"/g)).toHaveLength(2);
  });

  it("v3.46 256 的 webp 就是原檔重存（畫到畫面上每個像素最多差 4/255），60KB 內，?v 是內容雜湊", async () => {
    const [file, version] = brand.emblemFull.split("?v=");
    expect(file).toBe(`/assets/brand/emblem-${EMBLEM_FULL}.webp`);
    expect(version, `${file} 換過了：跑 node scripts/brand-icons.mjs`).toBe(sha(path.join(PUBLIC, file)));
    expect(fs.statSync(path.join(PUBLIC, file)).size).toBeLessThan(60 * 1024);
    const want = await sharp(path.join(PUBLIC, "brand-emblem.png")).ensureAlpha().raw().toBuffer();
    const have = await sharp(path.join(PUBLIC, file)).ensureAlpha().raw().toBuffer();
    expect(have.length).toBe(want.length);
    let worst = 0;
    for (let i = 0; i < want.length; i += 4) {
      worst = Math.max(worst, Math.abs(want[i + 3] - have[i + 3]));
      for (const c of [0, 1, 2]) worst = Math.max(worst, Math.abs(want[i + c] * want[i + 3] - have[i + c] * have[i + 3]) / 255);
    }
    expect(worst).toBeLessThanOrEqual(4);
  });

  it("分頁圖示：favicon.ico 還是 48／96／144 三張（Google 要 48 的倍數），整個檔 30KB 內；icon.png、apple-icon.png 各 30KB 內", () => {
    const app = path.join(process.cwd(), "src", "app");
    const ico = fs.readFileSync(path.join(app, "favicon.ico"));
    expect(readIco(ico).map(image => image.width)).toEqual([48, 96, 144]);
    expect(ico.length).toBeLessThan(30 * 1024);
    for (const name of ["icon.png", "apple-icon.png"]) expect(fs.statSync(path.join(app, name)).size, name).toBeLessThan(30 * 1024);
  });
});

describe("攻略卡片小圖（v3.37）", () => {
  it("每張主圖都有 384、768 兩張小圖（1536 的 1/4、1/2），檔名帶主圖雜湊；沒有多的檔（主站一版最多 19,500 檔）", () => {
    expect(CARD_WIDTHS).toEqual([384, 768]);
    const wanted = heroSlugs().flatMap(expectedThumbs).sort();
    const dir = path.join(PUBLIC, "assets", "guide-cards");
    const have = fs.readdirSync(dir).sort();
    expect(have, "主圖換過或新加了：跑 node scripts/guide-card-thumbs.mjs").toEqual(wanted);
    expect(wanted).toHaveLength(heroSlugs().length * CARD_WIDTHS.length);
  });

  it("站上每張攻略卡片都拿得到小圖，檔名規則跟腳本同一套；小圖比主圖小", () => {
    const cards = staticGuideCards();
    expect(cards.length).toBeGreaterThan(50);
    for (const card of cards) {
      expect(card.thumbs, `${card.href} 沒有小圖：跑 node scripts/guide-card-thumbs.mjs`).toBeTruthy();
      const slug = card.image.split("/").at(-2)!;
      expect([card.thumbs!.w384, card.thumbs!.w768].map(src => src.split("/").at(-1))).toEqual(expectedThumbs(slug));
      const size = (src: string) => fs.statSync(path.join(PUBLIC, src)).size;
      expect(size(card.thumbs!.w384)).toBeLessThan(size(card.thumbs!.w768));
      expect(size(card.thumbs!.w768)).toBeLessThan(size(card.image));
    }
    // 第一次 staticGuideCards() 要算每篇職業攻略的計算表，CI 的機器上超過預設的 30 秒（guides-hub.test.ts 同樣給 120 秒）
  }, 120_000);

  it("沒產小圖、或不是主圖的網址：不給（卡片照舊載主圖）", () => {
    expect(cardThumbs("/assets/guides/no-such-guide/hero.webp")).toBeUndefined();
    expect(cardThumbs("/a.webp")).toBeUndefined();
    expect(cardSrcSet({ image: "/a.webp" })).toBeUndefined();
  });

  it("srcset：384、768、主圖 1536 三個選，主圖留著（3 倍螢幕、桌機大圖不會比原本糊）", () => {
    expect(cardSrcSet({ image: "/assets/guides/x/hero.webp", thumbs: { w384: "/s.webp", w768: "/m.webp" } })).toBe("/s.webp 384w, /m.webp 768w, /assets/guides/x/hero.webp 1536w");
  });

  it("小圖的大小真的是 384×216、768×432", async () => {
    const [small, medium] = expectedThumbs(heroSlugs()[0]);
    for (const [file, width] of [[small, 384], [medium, 768]] as const) {
      const meta = await sharp(path.join(PUBLIC, "assets", "guide-cards", file)).metadata();
      expect([meta.width, meta.height]).toEqual([width, (width * 9) / 16]);
    }
  });

  const card = (over: Partial<GuideCard>): GuideCard => ({
    href: "/x", title: "楓之谷經典版 x", excerpt: "摘要", image: "/assets/guides/x/hero.webp", imageAlt: "圖", category: "轉職", tags: [], date: "2026-11-01",
    thumbs: { w384: "/assets/guide-cards/x.abcd1234-384.webp", w768: "/assets/guide-cards/x.abcd1234-768.webp" }, ...over,
  });

  it("/guides：大圖跟卡片都有 srcset＋sizes，src 照舊是主圖；大圖優先載、卡片 lazy", () => {
    const html = renderToString(createElement(GuidesHub, { cards: [card({ href: "/a", date: "2026-11-09" }), card({ href: "/b" }), card({ href: "/c", thumbs: undefined })], jobs: [], articles: [] }));
    const cardImgs = imgs(html).filter(img => img.includes("/assets/guides/x/hero.webp"));
    expect(cardImgs).toHaveLength(3);
    const [featured, withThumb, without] = cardImgs;
    expect(featured).toContain('src="/assets/guides/x/hero.webp"');
    expect(featured).toContain('srcSet="/assets/guide-cards/x.abcd1234-384.webp 384w, /assets/guide-cards/x.abcd1234-768.webp 768w, /assets/guides/x/hero.webp 1536w"');
    expect(featured).toContain('sizes="(min-width: 1024px) 1024px, 100vw"');
    expect(featured).toContain('fetchPriority="high"');
    expect(featured).not.toContain("loading=");
    expect(withThumb).toContain("x.abcd1234-384.webp 384w");
    expect(withThumb).toContain('sizes="(min-width: 1024px) 334px, (min-width: 640px) 50vw, 100vw"');
    expect(withThumb).toContain('loading="lazy"');
    // 沒小圖的卡片：只有 src，跟改之前一樣
    expect(without).not.toContain("srcSet");
    expect(without).toContain('loading="lazy"');
  });

  it("文末「接著看」的卡片也用小圖", () => {
    const html = renderToString(createElement(ReadNext, { next: card({ href: "/n" }), related: [card({ href: "/r" })] }));
    const [next, related] = imgs(html);
    expect(next).toContain("x.abcd1234-768.webp 768w");
    expect(next).toContain('sizes="(min-width: 640px) 240px, 100vw"');
    expect(related).toContain("x.abcd1234-384.webp 384w");
    expect(related).toContain('sizes="(min-width: 640px) 33vw, 112px"');
    for (const img of [next, related]) expect(img).toContain('loading="lazy"');
  });
});

describe("影片封面先載第一屏的（v3.37）", () => {
  const now = Date.parse("2027-01-02T00:00:00+08:00");
  const shorts = visibleEpisodes(now).filter(ep => ep.shorts);
  const mains = visibleEpisodes(now).filter(ep => ep.main);

  it("短影音一排：第一支封面優先載、不 lazy（第一屏最大的圖）；第二、三支不 lazy；第四支起 lazy", () => {
    expect(shorts.length).toBeGreaterThan(4);
    const covers = imgs(renderToString(createElement(ShortsRow, { builtAt: now, page: "videos" })));
    expect(covers).toHaveLength(shorts.length);
    expect(covers[0]).toContain('fetchPriority="high"');
    for (const cover of covers.slice(0, 3)) expect(cover).toContain('loading="eager"');
    for (const cover of covers.slice(1)) expect(cover).not.toContain("fetchPriority");
    for (const cover of covers.slice(3)) expect(cover).toContain('loading="lazy"');
  });

  it("/guides 上面那排四支也一樣", () => {
    const covers = imgs(renderToString(createElement(ShortsRow, { builtAt: now, page: "guides", limit: 4 })));
    expect(covers.map(cover => /loading="(\w+)"/.exec(cover)?.[1])).toEqual(["eager", "eager", "eager", "lazy"]);
    expect(covers[0]).toContain('fetchPriority="high"');
  });

  it("正片：第一支不 lazy（手機第一屏露出來），其他 lazy，都不搶優先", () => {
    expect(mains.length).toBeGreaterThan(1);
    const covers = imgs(renderToString(createElement(MainGrid, { builtAt: now })));
    expect(covers[0]).toContain('loading="eager"');
    for (const cover of covers.slice(1)) expect(cover).toContain('loading="lazy"');
    for (const cover of covers) expect(cover).not.toContain("fetchPriority");
  });

  it("封面的尺寸、樣式沒動（畫面不變）", () => {
    const [cover] = imgs(renderToString(createElement(ShortsRow, { builtAt: now, page: "videos" })));
    expect(cover).toContain('width="360"');
    expect(cover).toContain('height="640"');
    expect(cover).toContain('class="h-full w-full object-cover"');
  });
});

// v3.49：Noto Sans TC 每頁要下載 0.8–1.9MB（佔整頁 48–68%），改用裝置內建的字。
// 畫布出的圖（成績卡、改名卡、傷害數字）字型是寫死的字串，網頁字型拿掉後要點名繁體的內建字，
// 不然只剩 sans-serif，有的裝置會挑到日文或簡體字形
describe("中文用裝置內建的字（v3.49）", () => {
  const read = (...parts: string[]) => fs.readFileSync(path.join(process.cwd(), "src", ...parts), "utf8");

  it("layout 只載 Inter（英數字），不載中文字型", () => {
    const layout = read("app", "layout.tsx");
    expect(layout).toMatch(/import \{ Inter \} from "next\/font\/google";/);
    expect(layout).not.toContain("Noto_Sans_TC");
  });

  it("畫布用的字型字串都點名蘋方跟微軟正黑", () => {
    const files = [["app", "plan", "arena", "draw.ts"], ["app", "plan", "arena", "save-card.ts"], ["app", "plan", "leaf", "download.ts"], ["lib", "rename", "stage.ts"]];
    for (const parts of files) {
      const stacks = read(...parts).match(/[^\n]*sans-serif[^\n]*/g) ?? [];
      expect(stacks.length, parts.join("/")).toBeGreaterThan(0);
      for (const line of stacks) {
        expect(line, parts.join("/")).toContain('"PingFang TC"');
        expect(line, parts.join("/")).toContain('"Microsoft JhengHei"');
      }
    }
  });
});
