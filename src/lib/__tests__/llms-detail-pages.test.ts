/**
 * llms.txt 的單筆資料頁說明（v3.40）：六種單筆頁都要講，而且不能叫人去 sitemap 找——單筆頁 v2.85 起不在 sitemap。
 */
import { describe, expect, it } from "vitest";
import { GET } from "@/app/llms.txt/route";
import sitemap from "@/app/sitemap";

describe("llms.txt：單筆資料頁", () => {
  it("怪物、道具、任務、技能、地圖、NPC 都有寫網址怎麼組", async () => {
    const text = await GET().text();
    for (const kind of ["monsters", "items", "quests", "skills", "maps", "npcs"]) expect(text, kind).toMatch(new RegExp(`/db/${kind}/<[^>]+編號>`));
  });

  it("不再說「全部網址看 sitemap」；sitemap 真的沒有單筆頁", async () => {
    const text = await GET().text();
    expect(text).not.toContain("全部網址");
    expect(text).toContain("不列在 sitemap.xml");
    expect(sitemap().filter(entry => /\/db\/[a-z]+\/[^/]+$/.test(entry.url))).toEqual([]);
  });

  it("結束的活動頁有講已結束", async () => {
    const text = await GET().text();
    expect(text).toMatch(/楓葉武器衝卷規劃器.*已結束/);
    expect(text).toMatch(/萬聖節任務攻略.*已結束/);
  });
});
