/** 選地圖的搜尋（src/lib/map-search.ts，v3.48）：真資料跑。地圖導航、測速共用的 MapPicker 用這支 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { mapSearchMiss, searchMaps } from "@/lib/map-search";
import type { SearchRow } from "@/lib/types";

const rows = JSON.parse(fs.readFileSync(fileURLToPath(new URL("../../../public/data/search.json", import.meta.url)), "utf8")) as SearchRow[];

describe("searchMaps：只找地圖", () => {
  it("蝙蝠洞找得到；開頭相同的排前面；最多 20 筆；只回地圖", () => {
    expect(searchMaps(rows, "蝙蝠洞").map(row => row[2])).toContain("蝙蝠洞");
    const many = searchMaps(rows, "迷宮");
    expect(many.length).toBeLessThanOrEqual(20);
    expect(many.every(row => row[0] === "p")).toBe(true);
    const starts = searchMaps(rows, "螞蟻洞").map(row => String(row[2]).startsWith("螞蟻洞"));
    expect([...starts].sort((a, b) => Number(b) - Number(a))).toEqual(starts);
  });
  it("空白不找；輸入地圖編號找得到", () => {
    expect(searchMaps(rows, "  ")).toEqual([]);
    expect(searchMaps(rows, "105060000").map(row => row[2])).toEqual(["蝙蝠洞"]);
  });
});

describe("mapSearchMiss：找不到時要講話（以前輸入「殭屍」畫面完全沒反應）", () => {
  it("輸入的是怪物名：說出牠是怪物、給牠的編號（名字完全一樣的優先，不是殭屍菇菇）", () => {
    expect(searchMaps(rows, "殭屍")).toEqual([]);
    expect(mapSearchMiss(rows, "殭屍")).toEqual({ keyword: "殭屍", monster: { id: 5130107, name: "殭屍" } });
  });
  it("只打一部分也認得出怪物；什麼都不是就只回關鍵字", () => {
    expect(mapSearchMiss(rows, "小獵")?.monster?.name).toBe("小獵犬");
    expect(mapSearchMiss(rows, "ㄅㄅㄅ")).toEqual({ keyword: "ㄅㄅㄅ", monster: null });
  });
  it("沒打字、或找得到地圖：不出提示", () => {
    expect(mapSearchMiss(rows, " ")).toBeNull();
    expect(mapSearchMiss(rows, "蝙蝠洞")).toBeNull();
  });
});
