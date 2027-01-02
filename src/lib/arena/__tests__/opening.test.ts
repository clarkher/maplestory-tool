import fs from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OpeningSpot } from "@/app/plan/arena/Opening";
import { ARENA_MOBS, monsterOf, startState } from "../config";
import { arenaProfile } from "../jobs";
import { firstOpening, openingTitle } from "../opening";
import { DATA } from "./data";

describe("開場卡片寫進 html 的字", () => {
  const first = firstOpening(DATA);

  it("是什麼都沒存過的人進練功場會看到的那一份", () => {
    const start = arenaProfile({ level: 0, job: -1 });
    const state = startState(DATA, start.job, start.level, null, null);
    expect(first).toEqual({ monster: monsterOf(DATA, state)?.n, title: openingTitle(DATA, state), note: null });
  });

  it("怪是練功場有的、第二行寫得出職業 等級・武器・招式", () => {
    const names = DATA.monsters.filter(monster => ARENA_MOBS.includes(monster.id)).map(monster => monster.n);
    expect(names).toContain(first.monster);
    expect(first.title).toMatch(/^盜賊 25 等・[^・]+・[^・]+$/);
  });

  it("瀏覽器只載這個職業一路上來的攻略，拿整包攻略算也是同一份", () => {
    expect(firstOpening({ ...DATA, guides: { 400: DATA.guides[400] } })).toEqual(first);
  });

  // 行內程式要認得「不是第一次來」的每一種：漏一個，那種人就會先看到別人的怪跟職業
  it("存過東西的人先不顯示這份字：行內程式查的 key 跟程式讀的一樣", () => {
    const script = fs.readFileSync("src/app/plan/arena/Opening.tsx", "utf8");
    for (const key of ["ms-profile", "ms-arena", "ms-damage", "ms-arena-sound"]) expect(script).toContain(`s.getItem("${key}")`);
    expect(fs.readFileSync("src/lib/profile.ts", "utf8")).toContain('const STORAGE_KEY = "ms-profile"');
    expect(fs.readFileSync("src/lib/damage-store.ts", "utf8")).toContain('const KEY = "ms-damage"');
    const store = fs.readFileSync("src/lib/arena/store.ts", "utf8");
    expect(store).toContain('"ms-arena"');
    expect(store).toContain('"ms-arena-sound"');
  });

  // 手機慢網路一進頁面就要有這行字（它是這頁最大的一塊內容）：一定要在伺服器畫的 html 裡，而且不能包在 Suspense 裡面
  it("伺服器畫出來的 html 就有問句、職業武器招式，按鈕先不能按", () => {
    const html = renderToString(createElement(OpeningSpot, { first, children: null })).replaceAll("<!-- -->", "");
    expect(html).toContain(`<p data-first="" class="text-[19px] font-black leading-snug">60 秒打死幾隻${first.monster}？</p>`);
    expect(html).toContain(`>${first.title}</p>`);
    expect(html.match(/<button[^>]*>/g)?.every(button => button.includes('disabled=""'))).toBe(true);
    // 存過東西的人不先看到這份字：行內程式在卡片前面跑
    expect(html.indexOf("<script>")).toBeGreaterThan(-1);
    expect(html.indexOf("<script>")).toBeLessThan(html.indexOf("data-first"));
  });

  it("頁面把開場卡片放在 Suspense 外面（放裡面的話 html 只剩載入畫面，瀏覽器接手時整塊換掉）", () => {
    const page = fs.readFileSync("src/app/plan/arena/page.tsx", "utf8");
    expect(page).toMatch(/<OpeningSpot first=\{firstOpening\(staticCalcData\(\)\)\}>\s*<Suspense fallback=\{<ArenaLoading \/>\}>\s*<Arena \/>\s*<\/Suspense>\s*<\/OpeningSpot>/);
  });
});
