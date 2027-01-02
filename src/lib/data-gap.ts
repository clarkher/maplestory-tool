import type { Meta } from "./types";

/**
 * 遊戲資料比官方開放的內容舊的時候，關於頁照實說缺什麼（v3.44）。
 *
 * 判斷看 release.monsterLevelCap：pipeline/build.mjs 在「等級上限已經開了、但手上的怪物資料還是舊的」時
 * 才會另外設它（v3.38 起是 120，擋掉 10/15 舊數值的 Lv.140 殘暴炎魔）。資料跟上、把它拿掉，這段就不寫了。
 *
 * V003 開放內容照官方 2026-12-31 開機公告（Bid=84619）：開放地區試煉洞窟、組隊任務「昏暗坑道」，
 * 角色等級上限 150 級，轉職階段三轉。
 */
export function dataGapNote(meta: Meta): string | null {
  const { version, levelCap, monsterLevelCap } = meta.release;
  if (monsterLevelCap == null || monsterLevelCap >= levelCap) return null;
  const day = meta.dataGeneratedAt?.slice(0, 10);
  const from = [day ? `${day} 的` : "", meta.gameVersion ? `版本 ${meta.gameVersion}` : "舊版本"].join("");
  return `${version} 新開的試煉洞窟、組隊任務「昏暗坑道」，還有 Lv.${monsterLevelCap + 1} 以上的怪物、地圖、任務，`
    + `站上的查資料和練功推薦還沒有：遊戲資料是 ${from}，改版後還沒更新。`;
}
