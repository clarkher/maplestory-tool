import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CACHE_HEADERS, SECURITY_HEADERS } from "../cache-headers.mjs";
import { HTML_ONLY_KINDS as LINK_KINDS } from "../src/lib/html-only";
import { CF_HEADERS, HTML_ONLY_KINDS, ITEMS_HEADERS, OG_HEADERS, toHeadersFile, trimHtmlOnlyPages } from "../scripts/cf/build.mjs";

describe("標頭規則 Next 自己也要收（Vercel、CI 的一般建置走 next.config 的 headers）", () => {
  // v3.37 第一版寫了 "/arena/mob-:path*"：Cloudflare 那邊換成 "mob-*" 沒事，Next 建置直接掛
  // （Can not repeat "path" without a prefix and suffix），本機只跑 build:cf 看不出來。用 Next 自己帶的那份 path-to-regexp 驗。
  const { pathToRegexp } = createRequire(import.meta.url)("next/dist/compiled/path-to-regexp") as { pathToRegexp: (source: string) => RegExp };
  const rules = [...CACHE_HEADERS, ...SECURITY_HEADERS];

  it("每一條 source 都編得過", () => {
    for (const { source } of rules) expect(() => pathToRegexp(source), source).not.toThrow();
  });

  it("練功場的長快取規則真的對得到檔案：怪、角色、特效、地圖；card、thumb 對不到", () => {
    const long = rules.filter(rule => rule.source.startsWith("/arena/") && rule.headers[0].value.includes("immutable")).map(rule => pathToRegexp(rule.source));
    const hit = (url: string) => long.some(re => re.test(url));
    for (const file of readdirSync(join(__dirname, "..", "public", "arena"))) {
      expect(hit(`/arena/${file}`), file).toBe(/^(map\.webp|mob-|hero-|fx-)/.test(file));
    }
  });
});

describe("快取規則轉成 Cloudflare _headers", () => {
  const file = toHeadersFile(CACHE_HEADERS);

  it(":path* 換成 *，長快取在前", () => {
    expect(file.startsWith("/data/*\n  Cache-Control: public, max-age=31536000, immutable\n")).toBe(true);
    expect(file).toContain("/assets/*\n");
  });

  it("入口檔先拿掉前面規則的 Cache-Control 再設 must-revalidate（Cloudflare 會把多條命中的值串起來）", () => {
    expect(file).toContain("/data/meta.json\n  ! Cache-Control\n  Cache-Control: public, max-age=0, must-revalidate");
    expect(file).not.toContain("/data/*\n  ! Cache-Control");
  });

  it("Cloudflare 才需要的：/_next/static 檔名帶雜湊，放最前面長快取（Vercel 自己會給，next headers 不准設）", () => {
    const cf = toHeadersFile(CF_HEADERS);
    expect(cf.startsWith("/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n")).toBe(true);
    expect(CACHE_HEADERS.some(rule => rule.source.startsWith("/_next/"))).toBe(false);
    expect(cf).toContain("/data/meta.json\n  ! Cache-Control\n  Cache-Control: public, max-age=0, must-revalidate");
  });

  it("測試機整站加 noindex，正式機不加", () => {
    expect(file).not.toContain("X-Robots-Tag");
    expect(toHeadersFile(CACHE_HEADERS, { noindex: true }).endsWith("\n/*\n  X-Robots-Tag: noindex\n")).toBe(true);
  });
});

describe("v3.37 檔名固定的圖不再每次回伺服器問", () => {
  const cf = toHeadersFile(CF_HEADERS);
  const rule = (source: string) => new RegExp(`(?:^|\\n)${source.replace(/[.*]/g, "\\$&")}\\n  ! Cache-Control\\n  Cache-Control: ([^\\n]+)\\n`).exec(cf)?.[1];

  it("攻略文的圖（檔名固定、重畫會蓋掉）：10 分鐘內直接用，之後一天內先用舊的、背景去問；不能是一年", () => {
    expect(rule("/assets/guides/*")).toBe("public, max-age=600, stale-while-revalidate=86400");
  });

  it("練功場：網址帶 ?v=雜湊的地圖、怪、角色、特效一年；沒帶的（card、thumb）照舊一天", () => {
    expect(rule("/arena/*")).toBe("public, max-age=86400");
    for (const source of ["/arena/map.webp", "/arena/mob-*", "/arena/hero-*", "/arena/fx-*"]) expect(rule(source), source).toBe("public, max-age=31536000, immutable");
    // 長快取的那幾種，程式裡的網址真的都帶 ?v=
    const gen = ["sprites", "fx", "map"].map(name => readFileSync(join(__dirname, "..", "src", "lib", "arena", `${name}.gen.json`), "utf8")).join("\n");
    for (const src of gen.match(/\/arena\/[^"]+/g) ?? []) expect(src).toMatch(/\?v=[0-9a-f]{8}$/);
    const stage = readFileSync(join(__dirname, "..", "src", "app", "plan", "arena", "Stage.tsx"), "utf8");
    expect(stage).toContain("`/arena/map.webp?v=${map.v}`");
    expect(stage).toContain("`/arena/fx-${id}.webp?v=${FX[id].v}`");
    // 放一年的規則不能蓋到沒帶 ?v 的檔
    for (const file of readdirSync(join(__dirname, "..", "public", "arena"))) {
      if (!/^(map\.webp$|mob-|hero-|fx-)/.test(file)) expect(["card.webp", "thumb-archer.webp", "thumb-mage.webp", "thumb-thief.webp", "thumb-warrior.webp"], file).toContain(file);
    }
  });

  it("public 底下其他圖（影片封面、職業頭像、小地圖、分頁圖示…）：一天內直接用、七天內先用舊的再背景問", () => {
    for (const source of ["/videos/*", "/jobs/*", "/minimaps/*", "/skill-icons/*", "/avatar-showcase/*", "/rename/*", "/brand-emblem.png", "/og.jpg", "/favicon.ico", "/icon.png", "/apple-icon.png"]) {
      expect(rule(source), source).toBe("public, max-age=86400, stale-while-revalidate=604800");
    }
  });

  it("public 最上層放圖的資料夾都有規則（新加資料夾沒寫規則，Cloudflare 會給 max-age=0）", () => {
    const covered = CACHE_HEADERS.map(item => item.source.split("/")[1]);
    const dirs = readdirSync(join(__dirname, "..", "public"), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name);
    for (const dir of dirs) expect(covered, `public/${dir} 沒有快取規則（cache-headers.mjs）`).toContain(dir);
  });

  it("版本入口檔照舊每次回伺服器確認", () => {
    for (const source of ["/data/meta.json", "/data/guides/common.json", "/data/gear.json"]) expect(rule(source)).toBe("public, max-age=0, must-revalidate");
  });
});

describe("v3.37 安全標頭", () => {
  const block = "/*\n  Strict-Transport-Security: max-age=31536000\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n";

  it("三個 Worker 的 _headers 整站都帶四條；測試機的 noindex 照舊在最後", () => {
    for (const rules of [CF_HEADERS, ITEMS_HEADERS, OG_HEADERS]) expect(toHeadersFile(rules)).toContain(block);
    expect(toHeadersFile(CF_HEADERS, { noindex: true }).endsWith(`${block}\n/*\n  X-Robots-Tag: noindex\n`)).toBe(true);
  });

  it("不放整套 CSP（站上有 GA、AdSense、YouTube、綠界／LINE Pay 導頁，寫錯會擋掉）；Referrer-Policy 不能是 no-referrer（YouTube 內嵌會拒播）", () => {
    const keys = SECURITY_HEADERS.flatMap(item => item.headers.map(header => header.key));
    expect(keys).toEqual(["Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "X-Frame-Options"]);
    for (const rules of [CF_HEADERS, ITEMS_HEADERS, OG_HEADERS]) expect(toHeadersFile(rules)).not.toMatch(/Content-Security-Policy|no-referrer\b/);
  });

  it("道具圖、預覽圖那兩支的快取規則沒變", () => {
    expect(toHeadersFile(ITEMS_HEADERS).startsWith("/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n")).toBe(true);
    expect(toHeadersFile(ITEMS_HEADERS)).not.toContain("/data/");
    expect(toHeadersFile(OG_HEADERS).startsWith("/og/*\n  Cache-Control: public, max-age=86400\n")).toBe(true);
  });
});

describe("trimHtmlOnlyPages：道具、任務、NPC 頁只留 html", () => {
  it("刪編號的 txt 跟資料夾，留 html 跟清單頁自己的檔", () => {
    const out = mkdtempSync(join(tmpdir(), "item-trim-"));
    const items = join(out, "db", "items");
    mkdirSync(join(items, "123"), { recursive: true });
    mkdirSync(join(items, "__next.db"), { recursive: true });
    writeFileSync(join(items, "123.html"), "x");
    writeFileSync(join(items, "123.txt"), "x");
    writeFileSync(join(items, "123", "__next._full.txt"), "x");
    writeFileSync(join(items, "__next._full.txt"), "x");
    writeFileSync(join(items, "__next.db", "a.txt"), "x");
    writeFileSync(join(out, "db", "items.html"), "x");
    expect(trimHtmlOnlyPages(out, "items")).toBe(1);
    expect(readdirSync(items).sort()).toEqual(["123.html", "__next._full.txt", "__next.db"]);
    expect(readdirSync(join(out, "db"))).toContain("items.html");
    rmSync(out, { recursive: true, force: true });
  });

  it("建置刪檔的清單跟連結元件用的是同一份（不一樣的話連過去會 404）", () => {
    expect(HTML_ONLY_KINDS).toEqual([...LINK_KINDS]);
  });
});
