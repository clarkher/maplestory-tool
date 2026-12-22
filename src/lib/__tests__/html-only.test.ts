import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PageLink from "@/components/PageLink";
import { isHtmlOnlyPage } from "@/lib/html-only";

describe("只留 html 的單獨頁（v3.23）", () => {
  it("道具、任務、NPC 的單筆頁算，清單頁、帶參數的清單、其他種類不算", () => {
    for (const href of ["/db/items/1302000", "/db/quests/2136", "/db/npcs/1012100", "/db/quests/2136#steps"]) expect(isHtmlOnlyPage(href), href).toBe(true);
    for (const href of ["/db/quests", "/db/quests?id=2136", "/db/quests/", "/db/monsters/210100", "/db/maps/1", "/guides/quests-ossyria"]) expect(isHtmlOnlyPage(href), href).toBe(false);
  });

  it("PageLink 兩種都畫得出連結，樣式、data-ga 帶得過去", () => {
    for (const href of ["/db/quests/2136", "/db/monsters/210100"]) {
      const html = renderToStaticMarkup(createElement(PageLink, { href, className: "x", "data-ga": "y" } as never, "字"));
      expect(html).toContain(`href="${href}"`);
      expect(html).toContain('class="x"');
      expect(html).toContain('data-ga="y"');
    }
  });

  it("會連到這些頁的檔案不准直接用 next/link", () => {
    const root = "src";
    const bad = (fs.readdirSync(root, { recursive: true }) as string[])
      .filter(file => file.endsWith(".tsx") && !file.includes("__tests__") && !file.endsWith("PageLink.tsx"))
      .filter(file => {
        const source = fs.readFileSync(`${root}/${file}`, "utf8");
        return /from "next\/link"/.test(source) && /\/db\/(items|quests|npcs)\/|npcHref|itemPagePath|staticItemHref|SeoLinks\(/.test(source);
      });
    expect(bad).toEqual([]);
  });
});
