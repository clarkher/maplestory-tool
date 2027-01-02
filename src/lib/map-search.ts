/** 選地圖的搜尋：找地圖、找不到時要講什麼。MapPicker（地圖導航、練功測速）用；測試 __tests__/map-search.test.ts */
import type { SearchRow } from "./types";

const LIMIT = 20;
const normalize = (query: string) => query.trim().toLowerCase();

/** 名字開頭相同的排前面，再來是名字裡有的；輸入地圖編號也找得到 */
export function searchMaps(rows: SearchRow[], query: string): SearchRow[] {
  const keyword = normalize(query);
  if (!keyword) return [];
  const starts: SearchRow[] = [];
  const contains: SearchRow[] = [];
  for (const row of rows) {
    if (row[0] !== "p") continue;
    const name = String(row[2]).toLowerCase();
    if (name.startsWith(keyword)) starts.push(row);
    else if (name.includes(keyword) || String(row[1]) === keyword) contains.push(row);
    if (starts.length >= LIMIT) break;
  }
  return [...starts, ...contains].slice(0, LIMIT);
}

export type MapSearchMiss = { keyword: string; monster: { id: number; name: string } | null };

/**
 * 找不到地圖時的提示（v3.48，以前輸入「殭屍」畫面完全沒反應）：打的是怪物名就認出來，讓玩家去看牠在哪張圖。
 * 名字完全一樣的優先，再來是開頭相同、名字裡有的。沒打字、或找得到地圖回 null。
 */
export function mapSearchMiss(rows: SearchRow[], query: string): MapSearchMiss | null {
  const keyword = normalize(query);
  if (!keyword || searchMaps(rows, query).length) return null;
  const monsters = rows.filter(row => row[0] === "m").map(row => ({ id: Number(row[1]), name: String(row[2]) }));
  const monster =
    monsters.find(entry => entry.name.toLowerCase() === keyword) ??
    monsters.find(entry => entry.name.toLowerCase().startsWith(keyword)) ??
    monsters.find(entry => entry.name.toLowerCase().includes(keyword)) ??
    null;
  return { keyword: query.trim(), monster };
}
