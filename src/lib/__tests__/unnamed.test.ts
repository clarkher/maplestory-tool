/**
 * 上游沒名字、缺一半的東西（v3.40）：任務頁、查資料跟「拍賣買齊就能交」用同一套說法，不印「未命名道具 2040516」。
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { displayItemName as fromBuyQuests } from "@/lib/buy-quests";
import { staticQuests } from "@/lib/static-data";
import type { Quest } from "@/lib/types";
import { displayItemName, displayQuestText, tidyQuest } from "@/lib/unnamed";

const raw: Quest[] = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "public/data/quests.json"), "utf8"));

describe("沒名字的道具、地圖", () => {
  it("道具：卷軸寫「名字不明的卷軸」，其他寫「名字不明的道具」；有名字的不動", () => {
    expect(displayItemName({ id: 2040516, n: "未命名道具 2040516" })).toBe("名字不明的卷軸");
    expect(displayItemName({ id: 1302999, n: "未命名道具 1302999" })).toBe("名字不明的道具");
    expect(displayItemName({ id: 4000000, n: "藍寶殼" })).toBe("藍寶殼");
    // /plan/buy 用的是同一支
    expect(fromBuyQuests).toBe(displayItemName);
  });

  it("任務敘述：一串地名裡沒名字的拿掉，單獨出現的寫「名字不明的地圖」", () => {
    expect(displayQuestText("流浪煉金術師（地圖：冰原雪域山脈 / 冰原雪域、迷霧森林 / 奇幻村、未命名地圖 220000000、未命名地圖 240000000）知道")).toBe(
      "流浪煉金術師（地圖：冰原雪域山脈 / 冰原雪域、迷霧森林 / 奇幻村）知道",
    );
    expect(displayQuestText("（地圖：未命名地圖 220000000、奇幻村）")).toBe("（地圖：奇幻村）");
    expect(displayQuestText("去未命名地圖 220000000 找他")).toBe("去名字不明的地圖 找他");
    expect(displayQuestText("去弓箭手村找他")).toBe("去弓箭手村找他");
  });

  it("稱號任務的進度句：斜線前面的數字資料沒有，只留要完成幾個", () => {
    expect(displayQuestText("探索維多利亞島20個主要區域。 ● 進行情況： / 20 完成")).toBe("探索維多利亞島20個主要區域。 ● 要完成 20 個");
    expect(displayQuestText("● 進行情況： / 10 完成。")).toBe("● 要完成 10 個。");
    // 斜線前面有字的不動
    expect(displayQuestText("● 進行狀況 更換髮型 / 50 完成。")).toBe("● 進行狀況 更換髮型 / 50 完成。");
  });

  it("沒東西要換就回原本那個物件（幾千個任務不用每個都複製）", () => {
    const quest: Quest = { id: "1", n: "測試", cat: "活動", needItems: [{ id: 4000000, n: "藍寶殼", c: 1 }] };
    expect(tidyQuest(quest)).toBe(quest);
  });
});

describe("真的任務資料", () => {
  const tidy = staticQuests();

  it("資料檔裡本來有這些（沒有了代表上游補好，這支跟 unnamed.ts 可以收）", () => {
    expect(JSON.stringify(raw)).toContain("未命名");
  });

  it("整理過之後，任務頁讀到的每個任務都沒有「未命名」", () => {
    expect(tidy.filter(quest => JSON.stringify(quest).includes("未命名")).map(quest => quest.id)).toEqual([]);
    expect(tidy.length).toBe(raw.length);
  });

  it("3052、1201 的獎勵卷軸、6000 的地名、29005／29006／29014 的進度句", () => {
    const find = (id: string) => tidy.find(quest => quest.id === id)!;
    expect(find("3052").rewardItems!.filter(item => item.id === 2040516 || item.id === 2040513).map(item => item.n)).toEqual(["名字不明的卷軸", "名字不明的卷軸"]);
    expect(find("1201").rewardItems!.find(item => item.id === 2040514)!.n).toBe("名字不明的卷軸");
    expect(find("6000").texts![0].text).toContain("（地圖：冰原雪域山脈 / 冰原雪域、迷霧森林 / 奇幻村）");
    expect(find("29005").texts!.find(text => text.k === "1")!.text).toBe("稱號－新手探險家 探索維多利亞島20個主要區域。 ● 要完成 20 個");
    for (const id of ["29006", "29014"]) expect(find(id).texts!.find(text => text.k === "1")!.text, id).toContain("● 要完成 10 個。");
  });
});
