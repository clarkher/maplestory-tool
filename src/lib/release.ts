import meta from "../../public/data/meta.json";

/**
 * 目前開放的範圍，跟著資料檔（public/data/meta.json 的 release）走，不在前端寫死。
 * 10/15 自動上線把 pipeline/release.json 切到 V002、重建資料後，
 * 等級上限、「二轉／三轉」、地區這些字會一起變，不需要再改前端。
 */
export type ReleaseScope = { levelCap: number; maxAdvancementOrder: number; regions: string[] };

export const RELEASE = meta.release;

/** 目前的等級上限（V001 是 100，V002 是 120） */
export const LEVEL_CAP: number = meta.release.levelCap;

const ADVANCEMENT = ["初心者", "一轉", "二轉", "三轉", "四轉"];

export function advancementLabel(order: number): string {
  return ADVANCEMENT[order] ?? `${order} 轉`;
}

/** 楓之島、維多利亞島與天空之城 */
export function formatRegions(regions: string[]): string {
  if (regions.length <= 1) return regions[0] ?? "";
  return `${regions.slice(0, -1).join("、")}與${regions.at(-1)}`;
}

/** 一句話講完開放範圍：Lv.100、二轉、楓之島與維多利亞島 */
export function openScope(release: ReleaseScope): string {
  return `Lv.${release.levelCap}、${advancementLabel(release.maxAdvancementOrder)}、${formatRegions(release.regions)}`;
}

/** 目前開放到哪一轉（二轉／三轉） */
export const ADVANCEMENT_LABEL = advancementLabel(meta.release.maxAdvancementOrder);
