import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { staticAtlasMaps, staticItemPages, staticMonsters, staticNpcs, staticQuests, staticSkills } from "@/lib/static-data";

/**
 * 單筆資料頁全部不給搜尋引擎收（v2.85，11/29 AdSense 第二次「缺乏價值的內容」退件，使用者拍板 A：只留文章跟工具）。
 * 頁面照常能看、站內照常連得到（noindex, follow）；sitemap 只剩攻略、職業、工具、清單頁。
 */
const DETAIL = /\/db\/(items|maps|monsters|npcs|quests|skills)\/[^/]+$/;

const pages = [
  { kind: "items", load: () => import("@/app/db/items/[id]/page"), id: () => String(staticItemPages()[0].id) },
  { kind: "maps", load: () => import("@/app/db/maps/[id]/page"), id: () => String(staticAtlasMaps()[0].id) },
  { kind: "monsters", load: () => import("@/app/db/monsters/[id]/page"), id: () => String(staticMonsters()[0].id) },
  { kind: "npcs", load: () => import("@/app/db/npcs/[id]/page"), id: () => String(staticNpcs()[0].id) },
  { kind: "quests", load: () => import("@/app/db/quests/[id]/page"), id: () => String(staticQuests()[0].id) },
  { kind: "skills", load: () => import("@/app/db/skills/[id]/page"), id: () => String(staticSkills()[0].id) },
];

describe("單筆資料頁不收錄（v2.85）", () => {
  it("sitemap 沒有任何單筆資料頁，清單頁還在", () => {
    const urls = sitemap().map(entry => entry.url);
    expect(urls.filter(url => DETAIL.test(url))).toEqual([]);
    for (const kind of ["items", "maps", "monsters", "npcs", "quests", "skills"]) {
      expect(urls).toContain(`https://maplehelper.tw/db/${kind}`);
    }
  }, 60_000);

  for (const page of pages) {
    it(`${page.kind} 單筆頁 noindex、follow`, async () => {
      const { generateMetadata } = await page.load();
      const meta = await generateMetadata({ params: Promise.resolve({ id: page.id() }) });
      expect(meta.robots).toMatchObject({ index: false, follow: true });
    }, 60_000);
  }
});
