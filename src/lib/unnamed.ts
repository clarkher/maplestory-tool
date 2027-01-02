/**
 * 上游資料沒名字、缺一半的東西，畫面上怎麼寫（v3.40 從 buy-quests.ts 抽出來共用）。
 * 原本只有「拍賣買齊就能交的任務」（/plan/buy）會換，任務頁、查資料照樣印出「未命名道具 2040516」「未命名地圖 220000000」。
 * 現在任務資料一讀進來就整理一次（伺服器 static-data.ts 的 staticQuests、瀏覽器 data.ts 的 loadQuests），每一頁看到的都一樣。
 * 只換說法、不編名字：資料檔（public/data/quests.json）不動。
 */
import type { Quest, QuestRef } from "./types";

/** 上游沒名字的道具寫成「未命名道具 2040516」：卷軸（2040000–2049999）寫「名字不明的卷軸」，其他寫「名字不明的道具」，不編名字 */
export function displayItemName(item: Pick<QuestRef, "id" | "n">): string {
  if (!item.n.startsWith("未命名道具")) return item.n;
  return item.id >= 2040000 && item.id <= 2049999 ? "名字不明的卷軸" : "名字不明的道具";
}

/**
 * 任務敘述裡的兩種缺字：
 * - 「未命名地圖 220000000」：還沒有中文名的地圖。列在一串地名裡的直接拿掉（「A、B、未命名地圖 1、未命名地圖 2」→「A、B」），單獨出現的寫「名字不明的地圖」。
 * - 「進行情況： / 20 完成」：遊戲裡斜線前面是你現在的進度，資料沒有這個數字，只留要完成幾個。
 */
export function displayQuestText(text: string): string {
  return text
    .replace(/、未命名地圖 \d+/g, "")
    .replace(/未命名地圖 \d+、/g, "")
    .replace(/未命名地圖 \d+/g, "名字不明的地圖")
    .replace(/進行情況：\s*\/\s*(\d+)\s*完成/g, "要完成 $1 個");
}

const renameRows = <T extends Pick<QuestRef, "id" | "n">>(rows: T[] | undefined): T[] | undefined => {
  if (!rows?.some(row => displayItemName(row) !== row.n)) return rows;
  return rows.map(row => ({ ...row, n: displayItemName(row) }));
};

const ITEM_LISTS = ["needItems", "rewardItems", "startItems", "startNone", "startGiven"] as const;

/** 一個任務：道具清單的名字、三段敘述都整理過；沒東西要換就回原本那個物件 */
export function tidyQuest(quest: Quest): Quest {
  let next = quest;
  for (const key of ITEM_LISTS) {
    const rows = renameRows(quest[key] as Array<Pick<QuestRef, "id" | "n">> | undefined);
    if (rows !== quest[key]) next = { ...next, [key]: rows };
  }
  if (quest.texts?.some(entry => displayQuestText(entry.text) !== entry.text)) {
    next = { ...next, texts: quest.texts.map(entry => ({ ...entry, text: displayQuestText(entry.text) })) };
  }
  return next;
}

export const tidyQuests = (quests: Quest[]): Quest[] => quests.map(tidyQuest);
