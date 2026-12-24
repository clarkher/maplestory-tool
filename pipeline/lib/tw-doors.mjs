/**
 * 傳送門圖拿台服客戶端對一次（2026-12-23，玩家回報「可疑的山丘找不到傳送點」）。
 *
 * 傳送門連線的底是 v83（台服資料有些門沒寫目的地，不能整份換掉），但有些門台服已經拿掉、或改通到別張圖：
 * v83 的弓箭手村東部小山右上角有一扇 in00 通往可疑的山丘，台服那張圖只剩左右兩扇門，導航照樣叫人「走上面的傳送門」。
 *
 * 只對兩邊都已開放（maps.json 有 zh）、台服那張圖也有門清單的連線；台服整張沒門清單的照舊用 v83。
 *  - ok：台服那張圖有門通到同一張圖（門名不一樣也算），或沒得比
 *  - gone：同名的門在台服通到別張圖；或台服沒有這個門名，而它在 v83 是一扇真的門。連線拿掉
 *  - unsure：台服有這個門名但沒寫目的地（腳本門、出口落點），或只是從另一頭反推回來的。可能要靠 NPC、任務進去，
 *    連線留著，門名前面加 UNSURE，前端不寫「走上面的傳送門」這種肯定句（src/lib/portal-text.ts unsureDoor）
 */
export const UNSURE = "unsure:";

/** @returns {"ok" | "gone" | "unsure"} */
export function doorStatus({ from, to, name, v83Maps, portals, isOpen }) {
  if (!isOpen(from) || !isOpen(to) || !portals?.length) return "ok";
  if (portals.some(portal => Number(portal.targetMapId) === to)) return "ok";
  const same = portals.filter(portal => portal.name === name);
  if (same.some(portal => portal.targetMapId)) return "gone";
  if (same.length) return "unsure";
  // 台服沒有這個門名：v83 這張圖真的有這扇門就是拿掉了；沒有的是從另一頭反推的，只知道出來會到這裡
  const real = (v83Maps[from]?.p || []).some(([target, portal]) => target === to && portal === name);
  return real ? "gone" : "unsure";
}

/**
 * 把 gone 的拿掉、unsure 的門名加上記號。
 * 一扇 v83 的門 gone 了，另一頭照它反推回來的那條（0,0）也跟著拿掉——除非那一頭自己在台服或 v83 有門。
 * @param {Record<string, Array<[number, string, number, number, number?]>>} edges
 * @returns {{ edges: typeof edges, gone: Array<[number, number, string]>, unsure: Array<[number, number, string]> }}
 */
export function checkDoors(edges, { v83Maps, upstreamMaps, isOpen }) {
  const portalsOf = new Map((upstreamMaps || []).map(map => [Number(map.id), map.portals || []]));
  const status = (from, [to, name]) => doorStatus({ from, to, name, v83Maps, portals: portalsOf.get(from), isOpen });
  const gonePairs = new Set();
  for (const [key, list] of Object.entries(edges)) {
    for (const edge of list) if (status(Number(key), edge) === "gone") gonePairs.add(`${key}>${edge[0]}`);
  }
  const out = {};
  const gone = [];
  const unsure = [];
  for (const [key, list] of Object.entries(edges)) {
    const from = Number(key);
    const kept = [];
    for (const edge of list) {
      const [to, name] = edge;
      const result = status(from, edge);
      const guessed = !(v83Maps[from]?.p || []).some(([target]) => target === to);
      if (result === "gone" || (result === "unsure" && guessed && gonePairs.has(`${to}>${from}`))) gone.push([from, to, name]);
      else if (result === "unsure") {
        unsure.push([from, to, name]);
        kept.push([to, UNSURE + name, ...edge.slice(2)]);
      } else kept.push(edge);
    }
    out[key] = kept;
  }
  return { edges: out, gone, unsure };
}

/** 連線被拿掉之後，已開放的圖裡沒有任何一張走得進去的（可疑的山丘）：maps.json 記 ne，推薦、最多的圖都不算它 */
export function noEntryMaps(edges, gone, isOpen) {
  const entered = new Set();
  for (const [from, list] of Object.entries(edges)) if (isOpen(Number(from))) for (const [to] of list) entered.add(to);
  return [...new Set(gone.map(([, to]) => to))].filter(to => isOpen(to) && !entered.has(to)).sort((a, b) => a - b);
}
