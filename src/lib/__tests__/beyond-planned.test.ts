/**
 * v3.38：薪火（2026-12-17）等級上限 150。站上的練功攻略、點法只整理到 120（jobs.ts PLANNED_LEVEL），
 * 121 以上要能輸入、能算，但畫面上照實寫「還在整理」，不把 120 以前的內容說成是替 121 以上排的。
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { tenMinuteText } from "@/lib/damage-view";
import { availableSp } from "@/lib/skill-plan";
import { beyondPlanned, LEVEL_CAP, oldExpTableNote, PLANNED_LEVEL } from "@/lib/jobs";
import { BEYOND_PLANNED_GUIDES, beyondPlannedText, ceilingText } from "@/lib/now-plan";
import { bandOf, bandsFor } from "@/lib/route-planner";
import { totalStats } from "@/lib/gear";

const file = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

describe("等級上限 150、整理到 120", () => {
  it("上限 150；121～150 算超過整理範圍，120 以下不算", () => {
    expect(LEVEL_CAP).toBe(150);
    expect(PLANNED_LEVEL).toBe(120);
    expect(beyondPlanned(120)).toBe(false);
    expect(beyondPlanned(121)).toBe(true);
    expect(beyondPlanned(150)).toBe(true);
  });

  it("121～150 都落在最後一段 120–150", () => {
    const bands = bandsFor(211);
    for (const level of [120, 121, 130, 149, 150]) expect(bandOf(bands, level), `Lv.${level}`).toEqual({ from: 120, to: 150 });
  });

  it("技能點、能力點照三轉的規則往上算（四轉沒開）：每級 3 點技能點、5 點能力點", () => {
    // 三轉 70 等 1 點，之後每級 3 點：120 等 151、130 等 181、150 等 241
    expect(availableSp(211, 120)).toBe(151);
    expect(availableSp(211, 130)).toBe(181);
    expect(availableSp(211, 150)).toBe(241);
    // 能力點：每級 5 點＋初始 20＋三轉送的 5 點
    expect(totalStats(130, 211) - totalStats(120, 211)).toBe(50);
    expect(totalStats(150, 211)).toBe(5 * 150 + 25);
  });
});

describe("121 以上照實寫還在整理", () => {
  it("三種說明都寫 Lv.121 以上還在整理，不寫假的推薦", () => {
    for (const kind of ["train", "skill", "band"] as const) {
      const text = beyondPlannedText(kind);
      expect(text, kind).toContain("Lv.121 以上");
      expect(text, kind).toContain("還在整理");
    }
    expect(beyondPlannedText("skill")).toContain("點法只排到 Lv.120");
    expect(beyondPlannedText("skill")).toContain("四轉還沒開");
  });

  it("連到的三篇改版攻略都真的有這篇文章", () => {
    expect(BEYOND_PLANNED_GUIDES.map(guide => guide.href)).toEqual(["/guides/xinhuo-1217", "/guides/zakum-1217", "/guides/dim-tunnel-pq"]);
    for (const guide of BEYOND_PLANNED_GUIDES) {
      const slug = guide.href.replace("/guides/", "");
      expect(fs.existsSync(file(`src/content/guides/${slug}.md`)), guide.href).toBe(true);
    }
  });

  it("封頂提示：121 以上只說站上收到幾等，不說「目前開放的最高」「已經是你能去最好的」", () => {
    const ceiling = { level: 71, top: 73, best: true };
    expect(ceilingText(ceiling)).toBe("目前開放的練功圖最高到 Lv.73，這張已經是你能去最好的。");
    expect(ceilingText(ceiling, true)).toBe("站上收錄的練功圖最高到 Lv.73。");
  });
});

describe("Lv.120 以上的升級經驗還沒對過", () => {
  it("120 以上才有註記", () => {
    expect(oldExpTableNote(119)).toBeNull();
    expect(oldExpTableNote(120)).toContain("舊版經驗表");
    expect(oldExpTableNote(149)).toContain("還沒跟改版後的遊戲對過");
  });

  it("傷害計算機「占這一級幾 %」在 120 以上加註舊版經驗表", () => {
    expect(tenMinuteText({ exp: 100000, percent: 12.3 }, 100)).not.toContain("舊版經驗表");
    expect(tenMinuteText({ exp: 100000, percent: 0.3 }, 130)).toContain("（舊版經驗表）");
  });

  it("研究檔的經驗表 Lv.120～149 都有值，而且照舊版公式 floor(1.0548×前一級) 接得上 Lv.119", () => {
    const table = JSON.parse(fs.readFileSync(file("data/guides/quests-exp.json"), "utf8")).expTable.toNext as Record<string, number>;
    for (let level = 120; level < LEVEL_CAP; level += 1) {
      expect(table[String(level)], `Lv.${level}`).toBe(Math.floor(table[String(level - 1)] * 1.0548));
    }
    expect(table[String(LEVEL_CAP)]).toBeUndefined();
  });
});
