/**
 * 台服《新楓之谷：經典版》各版本的開放範圍，以及現在用哪一版。
 *
 * 用法：
 *   import { readActiveRelease } from "./release.mjs";
 *   const RELEASE = readActiveRelease();          // build.mjs 用它決定哪些地圖、職業、任務收錄
 *   writeActiveRelease("V002", { bulletinId });   // release-watch.mjs 看到官方開機公告後切換
 *
 * 現在用哪一版記在 pipeline/release.json（{"active": "V001"}），不寫死在程式裡：
 * 10/15 由 .github/workflows/release-on-open.yml 偵測到官方開機公告後改成 V002，
 * 重建資料、開 PR、自動合併。改版當天不需要有人動手。
 *
 * 客戶端資產會在改版前先放下一批地區的中文名，所以「有中文名」不等於已開放，
 * 地區一律以這裡的 mapRegions（上游資料的 regionName）把關。
 */
import fs from "node:fs";
import path from "node:path";

const DEFAULT_FILE = path.join(import.meta.dirname, "release.json");

const V001 = {
  version: "V001",
  title: "初心啟航",
  operator: "遊戲橘子（NEXON Korea 授權）",
  launchedAt: "2026-07-29",
  levelCap: 100,
  maxAdvancementOrder: 2,
  regions: ["楓之島", "維多利亞島"],
  mapRegions: ["楓之島", "維多利亞島", "奇幻村", "鯨魚號", "楓葉世界"],
  excludeMaps: [],
  nameFallbacks: {},
  pendingNameRegions: [],
  note: "客戶端資產含未開放內容，本站只保留已開放的部分：地圖要有中文名而且所在地區已開放，任務與職業以等級上限與轉職階段判斷。",
};

/**
 * 10/15《V002 覺醒的力量》。官方公告（Bid=83849、官方 Threads 10/02）：
 * 三轉、等級上限 100→120、開放天空之城、冰原雪域、廢礦區。
 * 上游把天空之城（含天空之城塔）歸在「冰原雪域」地區，所以 mapRegions 只要加冰原雪域與廢礦。
 */
const V002 = {
  ...V001,
  version: "V002",
  title: "覺醒的力量",
  launchedAt: "2026-10-15",
  levelCap: 120,
  maxAdvancementOrder: 3,
  regions: ["楓之島", "維多利亞島", "天空之城", "冰原雪域", "廢礦區"],
  mapRegions: [...V001.mapRegions, "冰原雪域", "廢礦"],
  // 殘暴炎魔祭壇與混沌殘暴炎魔祭壇：炎魔 Lv.140 超過上限，官方也沒說會開，
  // 整張圖（含炎魔召喚出來的怪）都不收
  excludeMaps: [280030000, 280030001],
  // 客戶端 1.15.2 還沒替這兩區的村莊、商店、天空之城塔入口補中文名（要等 10/15 的客戶端）。
  // 兩個村莊用官方公告的地區名；其餘同區地圖標成「名稱待更新」，不要把已開放的圖講成「未開放地圖」。
  // 上游之後給了正式名稱就以上游為準，這裡只補缺。
  nameFallbacks: { 200000000: "天空之城", 211000000: "冰原雪域" },
  pendingNameRegions: ["冰原雪域", "廢礦"],
};

export const RELEASES = { V001, V002 };

function assertKnown(version) {
  if (!RELEASES[version]) {
    throw new Error(`不認得的版本 ${version}，pipeline/release.mjs 只有 ${Object.keys(RELEASES).join("、")}`);
  }
}

/** 讀 pipeline/release.json 決定現在用哪一版；檔案不存在時用 V001。 */
export function readActiveRelease(file = DEFAULT_FILE) {
  const active = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).active : "V001";
  assertKnown(active);
  return RELEASES[active];
}

/** 切換版本，連同觸發切換的公告一起記下來，事後查得到是哪一則公告。 */
export function writeActiveRelease(version, openedBy = {}, file = DEFAULT_FILE) {
  assertKnown(version);
  fs.writeFileSync(file, `${JSON.stringify({ active: version, openedBy }, null, 2)}\n`);
}
