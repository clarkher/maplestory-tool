/**
 * 把原始資料合成前端要用的正規化檔案。
 *
 *  data/raw/artale.json     Artale 客戶端匯出：怪物數值、掉落、道具、任務、技能（中文，玩家實際玩的版本）
 *  data/raw/v83-maps.json   v83 Map.wz：傳送門連線、刷怪點與回生秒數、回城點、世界地圖區域
 *  data/raw/msio-maps.json  maplestory.io：只用來標記哪些地圖有小地圖圖檔（選用）
 *
 * 合的原則：中文名與遊戲數值一律以 Artale 為準；地圖拓樸與刷怪密度用 v83 補。
 * 對不起來的一律標記，不猜、不補假值。
 */
import fs from "node:fs";
import path from "node:path";
import { readJson, writeJson, humanBytes } from "./lib/http.mjs";
import { readActiveRelease } from "./release.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const RAW = path.join(ROOT, "data", "raw");
const OUT = path.join(ROOT, "public", "data");

/**
 * 一般怪物沒有指定 mobTime 時的回生秒數。
 * 客戶端只在 boss 之類的刷怪點填 mobTime，一般圖留 0 代表走伺服器預設節奏。
 * 這個 7 秒是經典版社群通用估值，用途是地圖之間互相比較，不是宣稱實際每小時經驗。
 */
const DEFAULT_RESPAWN_SECONDS = 7;

/**
 * 台服《新楓之谷：經典版》目前開放的範圍。各版本的設定在 pipeline/release.mjs，
 * 現在用哪一版記在 pipeline/release.json（10/15 由 release-on-open.yml 看到官方開機公告後切到 V002）。
 *
 * 這不是 Artale，也不是 GMS Classic——是遊戲橘子代理、2026-07-29 上線的台服經典版。
 * 客戶端資產包含尚未開放的內容（神木村、玩具城、Lv.180 的怪、四轉技能都在裡面）。
 * 一張地圖要同時符合三件事才算已開放：
 *
 *  1. 有中文名。沒有中文名的圖玩家在遊戲裡找不到，一律不收。
 *  2. 所在地區列在 RELEASE.mapRegions。
 *  3. 不在 RELEASE.excludeMaps（例如 V002 的殘暴炎魔祭壇：炎魔 Lv.140 超過上限）。
 *
 * 開服時只看第 1 點就夠了（當時只有已開放的地圖帶中文名），但客戶端會在改版前
 * 先替下一批地區補上中文名：1.15 就先放了冰原雪域 48 張、廢礦 23 張，
 * 而官方公告這兩區要到 2026-10-15 才跟三轉一起開。所以多加第 2 點把關，
 * 免得推薦玩家去一個進不去的地方。
 *
 * mapRegions 用的是上游資料的 regionName。奇幻村、鯨魚號在上游是獨立地區，
 * 楓葉世界是「全地區都會出現」的活動怪用的。上游還沒分類（regionName 空白）的圖照舊放行。
 * 有中文名但地區不在清單裡的，建置時會列在 meta.heldBackRegions 與輸出訊息裡。
 */
const RELEASE = readActiveRelease();

function main() {
  const artale = readJson(path.join(RAW, "artale.json"));
  const v83 = readJson(path.join(RAW, "v83-maps.json"));
  const msio = readJson(path.join(RAW, "msio-maps.json"), null);
  if (!artale) throw new Error("缺 data/raw/artale.json，先跑 npm run data:artale");
  if (!v83) throw new Error("缺 data/raw/v83-maps.json，先跑 npm run data:v83");

  fs.mkdirSync(OUT, { recursive: true });

  const allJobs = buildJobs(artale);
  const jobs = releasedJobs(allJobs);
  const { names: zhNames, heldBack } = collectChineseMapNames(artale);
  const pendingMarks = applyNameFallbacks(zhNames);
  const regions = buildRegions(v83);
  const maps = buildMaps(v83, zhNames, regions, msio);
  const graph = buildGraph(v83, maps);
  markPendingNames(maps.records, graph.edges, pendingMarks);
  const components = labelComponents(graph, maps);
  const nearestTown = computeNearestTowns(maps, graph, v83);
  const canonItem = itemAliases(artale);
  const monsters = buildMonsters(artale, v83, maps, canonItem);
  const items = buildItems(artale, monsters);
  const quests = buildQuests(artale, maps, allJobs, canonItem);
  const skills = buildSkills(artale, allJobs);
  const training = buildTraining(maps, v83, monsters);
  const farming = buildFarmingIndex(items, monsters, maps);
  const search = buildSearch({ monsters, items, quests, skills, maps });

  const report = {};
  report["maps.json"] = write("maps.json", maps.records);
  report["graph.json"] = write("graph.json", graph.edges);
  report["regions.json"] = write("regions.json", regions.list);
  report["nearest-town.json"] = write("nearest-town.json", nearestTown);
  report["monsters.json"] = write("monsters.json", monsters.list);
  report["items.json"] = write("items.json", items.list);
  report["quests.json"] = write("quests.json", quests.list);
  report["skills.json"] = write("skills.json", skills.list);
  report["jobs.json"] = write("jobs.json", jobs);
  report["training.json"] = write("training.json", training);
  report["farming.json"] = write("farming.json", farming);
  report["search.json"] = write("search.json", search);

  const meta = {
    gameVersion: artale.metadata?.gameVersion ?? null,
    dataGeneratedAt: artale.metadata?.generatedAt ?? null,
    dataGeneratedAtText: artale.metadata?.generatedAtText ?? null,
    ingest: artale.ingest ?? null,
    // 上游六個資料檔各自的版本，gameVersion 取的是其中最新的
    parts: artale.metadata?.parts ?? undefined,
    mapSource: { source: v83.source, url: v83.sourceUrl, extractedAt: v83.extractedAt },
    release: RELEASE,
    // 客戶端已經有中文名、但所在地區還沒開放而被擋下來的地圖數
    heldBackRegions: heldBack,
    assumptions: {
      defaultRespawnSeconds: DEFAULT_RESPAWN_SECONDS,
      expNote: "本站不提供每小時經驗值——那需要知道你的清怪速度。提供的是可查證的事實：一輪清完的總經驗、刷怪點數、回生秒數，以及據此換算的相對效率指數。",
      dropNote: "官方未公開掉落機率，本站不提供百分比。打寶排序依據是同一張圖能同時收到幾個目標與刷怪密度。",
      routeNote: "路線來自客戶端傳送門資料。跨大陸需搭乘遊戲內交通工具，會標成獨立一步。",
    },
    counts: {
      monsters: monsters.list.length,
      items: items.list.length,
      quests: quests.list.length,
      skills: skills.list.length,
      maps: Object.keys(maps.records).length,
      mapsWithChineseName: Object.values(maps.records).filter(map => map.zh).length,
      portalEdges: Object.values(graph.edges).reduce((sum, list) => sum + list.length, 0),
      towns: Object.values(maps.records).filter(map => map.t).length,
      regions: regions.list.length,
      walkableAreas: components.count,
      trainingMaps: training.length,
      farmableItems: Object.keys(farming).length,
    },
    coverage: {
      monstersWithSpawnData: monsters.withSpawnData,
      monstersWithoutSpawnData: monsters.list.length - monsters.withSpawnData,
      largestWalkableArea: components.largest,
    },
    builtAt: new Date().toISOString(),
  };
  report["meta.json"] = write("meta.json", meta, true);

  console.log("=== 輸出 ===");
  for (const [name, size] of Object.entries(report)) console.log(`  ${name.padEnd(18)} ${humanBytes(size)}`);
  console.log("\n=== 統計 ===");
  console.log(JSON.stringify(meta.counts, null, 2));
  console.log(JSON.stringify(meta.coverage, null, 2));
  if (Object.keys(heldBack).length) {
    console.log("\n=== 有中文名但地區尚未開放，沒有收錄 ===");
    for (const [region, count] of Object.entries(heldBack)) console.log(`  ${region.padEnd(8)} ${count} 張`);
    console.log("  官方開放後，在 pipeline/release.mjs 加新版本、把 pipeline/release.json 切過去再重建。");
  }
}

function write(name, value, pretty = false) {
  return writeJson(path.join(OUT, name), value, { pretty });
}

/* ------------------------------------------------------------------ 職業 */

/** 職業代碼對照從技能資料反推——那是唯一同時有代碼與中文名的地方。 */
function buildJobs(artale) {
  const byId = new Map();
  for (const skill of artale.skills || []) {
    const id = Number(skill.jobId);
    if (!Number.isFinite(id) || byId.has(id)) continue;
    byId.set(id, {
      id,
      name: skill.jobName || "",
      group: skill.jobGroup || "",
      groupOrder: skill.jobGroupOrder ?? 99,
      adv: skill.advancement || "",
      advOrder: skill.advancementOrder ?? 99,
    });
  }
  return [...byId.values()].sort((a, b) =>
    a.groupOrder - b.groupOrder || a.advOrder - b.advOrder || a.id - b.id);
}

/** 玩家選單只列得到的職業：遊戲開放到二轉，管理與活動用的也不算職業。 */
function releasedJobs(jobs) {
  return jobs.filter(job =>
    job.advOrder <= RELEASE.maxAdvancementOrder
    && !job.group.includes("管理")
    && !job.group.includes("特殊"));
}

/* ------------------------------------------------------------------ 地圖 */

function collectChineseMapNames(artale) {
  const zh = new Map();
  const held = new Map();
  const absorb = entry => {
    if (!entry || entry.unnamed) return;
    const id = Number(entry.id);
    if (!Number.isFinite(id) || zh.has(id)) return;
    // 上游還沒分類的圖（regionName 空白）照舊放行，有分類的要在已開放清單裡
    if (entry.regionName && !RELEASE.mapRegions.includes(entry.regionName)) {
      held.set(id, entry.regionName);
      return;
    }
    // 地區開了但這張圖不開（例如殘暴炎魔祭壇），跟未開放的圖一樣不帶中文名
    if (RELEASE.excludeMaps?.includes(id)) {
      held.set(id, `${entry.regionName || "未分類"}（版本設定排除）`);
      return;
    }
    zh.set(id, {
      name: entry.name || "",
      street: entry.street || "",
      mark: entry.markKey || "",
      region: entry.regionName || "",
    });
  };
  for (const monster of artale.monsters || []) for (const map of monster.maps || []) absorb(map);
  for (const quest of artale.quests || []) {
    for (const key of ["startNpc", "endNpc"]) for (const map of quest[key]?.maps || []) absorb(map);
  }
  const heldBack = {};
  for (const region of held.values()) heldBack[region] = (heldBack[region] || 0) + 1;
  return { names: zh, heldBack };
}

/**
 * 新開放地區的客戶端常常還沒補齊中文名（村莊、商店、天空之城塔入口）。
 * 村莊用 RELEASE.nameFallbacks 補官方名稱（上游有名稱時以上游為準）；
 * 回傳新開放地區用到的地圖標記，同標記但沒有名稱的圖在 buildMaps 標成「名稱待更新」。
 * 用地圖標記而不是世界地圖代碼篩：同一張世界地圖底下還有之後版本才開的獅子王城。
 */
function applyNameFallbacks(zhNames) {
  for (const [key, name] of Object.entries(RELEASE.nameFallbacks ?? {})) {
    const id = Number(key);
    if (!zhNames.has(id)) zhNames.set(id, { name, street: "", mark: "", region: "" });
  }
  const pending = new Set(RELEASE.pendingNameRegions ?? []);
  return new Set([...zhNames.values()].filter(entry => pending.has(entry.region) && entry.mark).map(entry => entry.mark));
}

/**
 * 從新開放地區有名稱的圖沿著傳送門往外走，走得進去、同地圖標記、但還沒有中文名的圖
 * 標成 op（前端顯示「名稱待更新」）。副本、測試圖走不進去就不標；排除的圖（炎魔祭壇）不往裡走。
 */
function markPendingNames(records, edges, pendingMarks) {
  if (!pendingMarks.size) return;
  const excluded = new Set(RELEASE.excludeMaps ?? []);
  const queue = Object.keys(records).filter(id => records[id].zh && pendingMarks.has(records[id].mk));
  const seen = new Set(queue);
  while (queue.length) {
    const current = queue.shift();
    for (const [target] of edges[current] || []) {
      const id = String(target);
      const record = records[id];
      if (seen.has(id) || !record || excluded.has(target)) continue;
      seen.add(id);
      if (record.zh) {
        queue.push(id);
      } else if (pendingMarks.has(record.mk)) {
        record.op = 1;
        queue.push(id);
      }
    }
  }
}

/** 世界地圖 → 每張地圖屬於哪個區域，以及它在世界地圖上的座標。 */
function buildRegions(v83) {
  const list = [];
  const mapToRegion = new Map();
  const titleOf = new Map();

  // 母地圖（WorldMap.img）的 spot 帶有大陸標題，先收起來當名稱來源
  for (const region of v83.regions || []) {
    for (const spot of region.spots) {
      if (spot.title) for (const mapId of spot.maps) titleOf.set(mapId, spot.title);
    }
  }

  for (const region of v83.regions || []) {
    if (!region.parent) continue; // WorldMap.img 本身是總表，不算一個區域
    const maps = [];
    const spots = [];
    for (const spot of region.spots) {
      for (const mapId of spot.maps) {
        maps.push(mapId);
        if (!mapToRegion.has(mapId)) mapToRegion.set(mapId, region.key);
      }
      spots.push([spot.maps[0], spot.x ?? 0, spot.y ?? 0]);
    }
    const title = maps.map(id => titleOf.get(id)).find(Boolean) || region.key;
    list.push({ key: region.key, title, maps: [...new Set(maps)], spots });
  }
  return { list, mapToRegion };
}

function buildMaps(v83, zhNames, regions, msio) {
  const records = {};
  const hasMinimap = new Set(msio ? Object.keys(msio.maps).filter(id => msio.maps[id].mm) : []);

  // 客戶端的 town 旗標有 1290 張圖是 1，那不是「城鎮」而是「可在此復活」的旗標。
  // 玩家心裡的城鎮 = 別的地圖會回到這裡的那個點，所以用 returnMap 的目標集合來認定。
  const townSet = new Set();
  for (const raw of Object.values(v83.maps)) if (raw.ret) townSet.add(raw.ret);

  const ids = new Set([...Object.keys(v83.maps), ...[...zhNames.keys()].map(String)]);
  for (const key of ids) {
    const id = Number(key);
    const raw = v83.maps[key] || {};
    const zh = zhNames.get(id);

    // 只輸出中文。上游沒給中文名的地圖就留空——與其顯示玩家在遊戲裡
    // 根本找不到的英文名（或別的版本翻錯的中文名），不如誠實留白。
    const record = {
      zh: zh?.name || "",
      st: zh?.street || "",
      t: townSet.has(id) ? 1 : undefined,
      ret: raw.ret,
      mk: zh?.mark || raw.mk || undefined,
      rg: regions.mapToRegion.get(id) || undefined,
      rate: raw.rate,
      mm: hasMinimap.has(key) ? 1 : undefined,
    };
    for (const field of Object.keys(record)) if (record[field] === undefined) delete record[field];
    records[id] = record;
  }
  return { records };
}

/**
 * 傳送門圖。走得過去的門原則上走得回來，所以一般傳送門（pt 2、3）建成雙向；
 * 只有腳本型／單向門保持有向，避免規劃出走不通的路。
 */
function buildGraph(v83, maps) {
  const edges = {};
  const addEdge = (from, to, name, x, y) => {
    const list = (edges[from] ||= []);
    if (list.some(edge => edge[0] === to)) return;
    list.push([to, name, x, y]);
  };

  for (const [key, raw] of Object.entries(v83.maps)) {
    const from = Number(key);
    for (const [to, portalName, targetName, type, x, y] of raw.p || []) {
      if (!maps.records[to] || to === from) continue;
      addEdge(from, to, portalName || "", x, y);
      // pt 2/3 是玩家走進去的一般門，反向必然存在；其餘（腳本、隱藏）不臆測
      if (type === 2 || type === 3) addEdge(to, from, targetName || "", 0, 0);
    }
  }
  return { edges };
}

/** 標出各個「走得到彼此」的區塊，跨區塊就是要搭船／計程車。 */
function labelComponents(graph, maps) {
  const seen = new Set();
  let count = 0;
  let largest = 0;
  for (const key of Object.keys(maps.records)) {
    const start = Number(key);
    if (seen.has(start)) continue;
    count += 1;
    let size = 0;
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const current = stack.pop();
      size += 1;
      for (const [next] of graph.edges[current] || []) {
        if (!seen.has(next)) {
          seen.add(next);
          stack.push(next);
        }
      }
    }
    largest = Math.max(largest, size);
  }
  return { count, largest };
}

/**
 * 每張圖的預設出發城鎮。
 * 客戶端的 returnMap 就是玩家死掉／回城會到的那個點，直接拿來用最準；
 * 沒有 returnMap 的圖再從所有城鎮做一次反向 BFS 找最近的。
 */
function computeNearestTowns(maps, graph, v83) {
  const result = {};
  for (const [key, raw] of Object.entries(v83.maps)) {
    if (raw.ret && maps.records[raw.ret] && raw.ret !== Number(key)) result[key] = [raw.ret, 0];
  }

  const reverse = {};
  for (const [from, list] of Object.entries(graph.edges)) {
    for (const [to] of list) (reverse[to] ||= []).push(Number(from));
  }
  const queue = [];
  for (const [key, record] of Object.entries(maps.records)) {
    if (!record.t) continue;
    result[key] = [Number(key), 0];
    queue.push(Number(key));
  }
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    const [town, distance] = result[current];
    for (const previous of reverse[current] || []) {
      if (result[previous]) continue;
      result[previous] = [town, distance + 1];
      queue.push(previous);
    }
  }
  return result;
}

/* ---------------------------------------------------------------- 怪物 */

function buildMonsters(artale, v83, maps, canonItem) {
  // 反查：怪物 id → 出現在哪些地圖、各幾個刷怪點、回生秒數
  const spawnOf = new Map();
  for (const [key, raw] of Object.entries(v83.maps)) {
    for (const [mobId, count, mobTime] of raw.m || []) {
      if (!spawnOf.has(mobId)) spawnOf.set(mobId, []);
      spawnOf.get(mobId).push([Number(key), count, mobTime || 0]);
    }
  }

  const released = new Set(
    Object.entries(maps.records).filter(([, record]) => record.zh).map(([key]) => Number(key)),
  );

  let withSpawnData = 0;
  const list = (artale.monsters || [])
    // 只有出現在已開放地圖上的怪才算進得去；其餘是客戶端裡尚未開放的內容
    .filter(monster => (monster.maps || []).some(map => released.has(Number(map.id))))
    .map(monster => {
    const id = Number(monster.id);
    const stats = monster.stats || {};
    const declaredMaps = (monster.maps || []).map(map => Number(map.id)).filter(Number.isFinite);
    const spawns = spawnOf.get(id) || [];
    if (spawns.length) withSpawnData += 1;

    const record = {
      id,
      n: monster.name || "",
      un: monster.unnamed ? 1 : undefined,
      lv: monster.level ?? stats.level ?? null,
      exp: stats.exp ?? 0,
      hp: stats.maxHP ?? 0,
      pad: stats.PADamage ?? 0,
      pdd: stats.PDDamage ?? 0,
      mad: stats.MADamage ?? 0,
      mdd: stats.MDDamage ?? 0,
      acc: stats.acc ?? 0,
      eva: stats.eva ?? 0,
      spd: stats.speed ?? 0,
      und: stats.undead ? 1 : undefined,
      el: compactElemental(monster.elemental),
      maps: declaredMaps,
      sp: spawns.length ? spawns : undefined,
      drops: [...new Set((monster.drops || []).map(drop => canonItem(Number(drop.id))).filter(Number.isFinite))],
    };
    for (const field of Object.keys(record)) if (record[field] === undefined) delete record[field];
    return record;
  });

  return { list, withSpawnData, byId: new Map(list.map(monster => [monster.id, monster])) };
}

function compactElemental(elemental) {
  if (!elemental?.values) return undefined;
  const short = { immune: "i", strong: "s", weak: "w", normal: "n" };
  const out = {};
  for (const [element, value] of Object.entries(elemental.values)) {
    if (value && value !== "normal") out[element[0]] = short[value] || value[0];
  }
  return Object.keys(out).length ? out : undefined;
}

/* ---------------------------------------------------------------- 道具 */

/**
 * 舊道具編號 → 道具表裡的編號。
 *
 * 上游 1.15 起把同名的道具併成一筆，被併掉的編號列在保留那筆的 mergedIds，
 * 不再單獨出現在道具表（例如紅夢褲 1061029 併進 1060022）。
 * 但怪物掉落與任務條件還是寫原本的編號，不換過來前端會顯示成查不到的道具。
 */
function itemAliases(artale) {
  const alias = new Map();
  for (const item of artale.items || []) {
    const keep = Number(item.id);
    for (const merged of item.mergedIds || []) {
      const id = Number(merged);
      if (Number.isFinite(id) && id !== keep) alias.set(id, keep);
    }
  }
  return id => alias.get(id) ?? id;
}

function buildItems(artale, monsters) {
  const list = (artale.items || []).map(item => {
    const sources = item.sources || {};
    const record = {
      id: Number(item.id),
      n: item.name || "",
      d: item.desc || undefined,
      c: item.category || "",
      s: item.subcategory || undefined,
      un: item.unnamed ? 1 : undefined,
      eq: compactEquip(item.equipStats),
      // 每種來源的識別欄位名稱不同（monsterId / questId / recipeId），不能一律當 id 抓
      dm: pluckIds(sources.monsterDrops, "monsterId")?.filter(id => monsters.byId.has(id)),
      qr: pluckStrings(sources.questRewards, "questId"),
      qq: pluckStrings(sources.questRequirements, "questId"),
      sh: sources.shops?.length || undefined,
      cf: pluckIds(sources.crafts, "recipeId"),
      // 商店最高售價，拿來估「撿了值不值得」。這是 NPC 店家的標價，不是玩家間的行情。
      price: shopPrice(sources.shops),
    };
    for (const field of Object.keys(record)) {
      const value = record[field];
      if (value === undefined || (Array.isArray(value) && !value.length)) delete record[field];
    }
    return record;
  });
  return { list, byId: new Map(list.map(item => [item.id, item])) };
}

/**
 * NPC 商店的最高單價。同一個道具在不同店家可能不同價，取最高的當參考。
 *
 * 有些店是整組賣（通行證遠端商店：箭矢 2000 支 1400），要除以組數才是一個的價錢。
 * 上游標成 hiddenByDefault 的是「非本期限時售價」，現在買不到這個價，不算。
 */
function shopPrice(shops) {
  if (!Array.isArray(shops) || !shops.length) return undefined;
  const prices = shops
    .filter(shop => !shop?.hiddenByDefault)
    .map(shop => (Number(shop?.price) || 0) / Math.max(Number(shop?.count) || 1, 1))
    .map(price => Math.round(price * 100) / 100)
    .filter(price => price > 0);
  return prices.length ? Math.max(...prices) : undefined;
}

function pluckIds(rows, key = "id") {
  if (!Array.isArray(rows) || !rows.length) return undefined;
  const ids = [...new Set(rows.map(row => Number(row?.[key] ?? row?.id ?? row)).filter(Number.isFinite))];
  return ids.length ? ids : undefined;
}

function pluckStrings(rows, key = "id") {
  if (!Array.isArray(rows) || !rows.length) return undefined;
  const ids = [...new Set(rows.map(row => String(row?.[key] ?? row?.id ?? row)).filter(value => value && value !== "undefined"))];
  return ids.length ? ids : undefined;
}

function compactEquip(stats) {
  if (!stats) return undefined;
  const keep = ["reqLevel", "reqJob", "reqSTR", "reqDEX", "reqINT", "reqLUK", "incSTR", "incDEX",
    "incINT", "incLUK", "incMHP", "incMMP", "incPAD", "incMAD", "incPDD", "incMDD",
    "incACC", "incEVA", "incSpeed", "incJump", "tuc", "islot", "attackSpeed"];
  const out = {};
  for (const key of keep) {
    const value = stats[key];
    if (value !== undefined && value !== null && value !== 0 && value !== "") out[key] = value;
  }
  return Object.keys(out).length ? out : undefined;
}

/* ---------------------------------------------------------------- 任務 */

function buildQuests(artale, maps, jobs, canonItem) {
  const advOf = new Map(jobs.map(job => [job.id, job.advOrder]));
  const reachableJob = (codes) => {
    if (!codes?.length) return true;
    // 職業代碼查不到轉職階段時不擋，寧可多列也不要漏掉不限職業的任務
    return codes.some(code => (advOf.get(code) ?? 0) <= RELEASE.maxAdvancementOrder);
  };

  const list = (artale.quests || [])
    .filter(quest => (quest.minLevel ?? 0) <= RELEASE.levelCap)
    .filter(quest => reachableJob(quest.startRequirements?.jobs))
    .map(quest => {
    const start = quest.startRequirements || {};
    const complete = quest.completeRequirements || {};
    const rewards = quest.completeRewards || {};
    const startRewards = quest.startRewards || {};
    return dropEmpty({
      id: String(quest.id),
      n: quest.name || "",
      cat: quest.category || "",
      parent: quest.parent || undefined,
      minLv: quest.minLevel ?? undefined,
      maxLv: quest.maxLevel ?? undefined,
      jobs: start.jobs?.length ? start.jobs : undefined,
      pre: start.quests?.length ? start.quests.map(entry => String(entry.id ?? entry)) : undefined,
      next: quest.nextQuest ? String(quest.nextQuest) : undefined,
      sNpc: npcRef(quest.startNpc, maps),
      eNpc: npcRef(quest.endNpc, maps),

      // 完成條件
      needItems: rowRefs(complete.items, canonItem),
      needMobs: rowRefs(complete.monsters),

      // 接取條件：有些任務要先帶著道具、或先練到某個技能才接得到
      startItems: rowRefs(start.items, canonItem),
      startSkills: skillRefs(start.skills),

      // 獎勵。接受時就給的跟完成才給的分開，不要混成一筆
      exp: rewards.exp ?? undefined,
      money: rewards.money ?? undefined,
      pop: rewards.pop ?? undefined,
      rewardItems: rewardRefs(rewards.items, canonItem),
      rewardSkills: skillRefs(rewards.skills),
      startExp: startRewards.exp ?? undefined,
      startGiven: rewardRefs(startRewards.items, canonItem),

      medal: quest.medalCategory || undefined,

      // 起始地圖在楓之島（地圖編號小於一億就是楓之島）。
      // 離島之後回不去，所以這些任務對已轉職的角色沒有意義。
      island: onMapleIsland(quest.startNpc) ? 1 : undefined,

      // 任務敘述是「可接／進行中／完成後」三段的陣列，先前被當成物件而整段沒顯示出來
      texts: questTexts(quest.texts),

      // 這個任務牽涉到的其他 NPC，不只起訖兩個
      npcs: relatedNpcs(quest, maps),
    });
  });
  return { list };
}

/**
 * 任務敘述。原文照留。
 * 曾經把內文的「未命名地圖 211000001」換成 v83 的英文名，但玩家在遊戲裡看到的是中文，
 * 英文名對他沒有用；別的版本的中文名又對不上這版的地圖。沒有正確中文就不要亂填。
 */
function questTexts(texts) {
  if (!Array.isArray(texts) || !texts.length) return undefined;
  const rows = texts
    .filter(entry => entry?.text)
    .map(entry => ({
      k: String(entry.key ?? ""),
      label: entry.label || "",
      text: String(entry.text),
    }));
  return rows.length ? rows : undefined;
}

/**
 * 楓之谷的地圖編號規則：region = 編號 ÷ 一億。楓之島是第 0 區，
 * 所以編號小於一億（楓之路 40000、楓葉村 1010004、楓之港口 2000000）都算楓之島。
 */
function onMapleIsland(npc) {
  const mapId = Number(npc?.maps?.[0]?.id);
  return Number.isFinite(mapId) && mapId < 100000000;
}

function skillRefs(rows) {
  if (!Array.isArray(rows) || !rows.length) return undefined;
  const ids = rows.map(row => Number(row?.id ?? row)).filter(Number.isFinite);
  return ids.length ? ids : undefined;
}

function relatedNpcs(quest, maps) {
  const startId = Number(quest.startNpc?.id);
  const endId = Number(quest.endNpc?.id);
  const seen = new Map();
  for (const npc of quest.refs?.npcs || []) {
    const id = Number(npc?.id);
    if (!Number.isFinite(id) || id === startId || id === endId || seen.has(id)) continue;
    seen.set(id, npcRef(npc, maps));
  }
  return seen.size ? [...seen.values()] : undefined;
}

function npcRef(npc, maps) {
  if (!npc) return undefined;
  const mapId = Number(npc.maps?.[0]?.id);
  const record = Number.isFinite(mapId) ? maps.records[mapId] : null;
  return dropEmpty({
    id: Number(npc.id),
    n: npc.name || "",
    map: Number.isFinite(mapId) ? mapId : undefined,
    mapName: record ? record.zh || record.en || "" : undefined,
  });
}

/** canon 只給道具用（換成道具表裡的編號）；怪物需求不要經過它。 */
function rowRefs(rows, canon = id => id) {
  if (!Array.isArray(rows) || !rows.length) return undefined;
  return rows.map(row => dropEmpty({ id: canon(Number(row.id)), n: row.name || "", c: row.count ?? undefined }));
}

/**
 * 獎勵道具。
 *
 * 客戶端把「給你」跟「收走」放在同一個獎勵清單裡，靠 action 分辨——
 * 847 筆裡有 387 筆是 action=remove，那是完成時被收走的任務道具，不是獎勵。
 * 全部照列會讓玩家以為拿得到一堆根本不會進背包的東西。
 *
 * 另外 250 筆是 random（一堆裡隨機給一樣）、167 筆綁職業，這兩種都標記起來，
 * 前端才有辦法照實說「隨機給一樣」而不是「這些全拿」。
 */
function rewardRefs(rows, canon = id => id) {
  if (!Array.isArray(rows) || !rows.length) return undefined;
  const kept = rows
    .filter(row => row?.action !== "remove")
    .map(row => dropEmpty({
      id: canon(Number(row.id)),
      n: row.name || "",
      c: row.count ?? undefined,
      rand: row.random ? 1 : undefined,
      job: row.job || undefined,
    }));
  return kept.length ? kept : undefined;
}

function dropEmpty(object) {
  for (const key of Object.keys(object)) {
    const value = object[key];
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)) {
      delete object[key];
    }
  }
  return object;
}

/* ---------------------------------------------------------------- 技能 */

function buildSkills(artale, allJobs) {
  const advOf = new Map(allJobs.map(job => [job.id, job.advOrder]));
  const list = (artale.skills || [])
    // 三轉四轉的技能現在學不到，列出來只會讓人以為練得到
    .filter(skill => (advOf.get(Number(skill.jobId)) ?? 9) <= RELEASE.maxAdvancementOrder)
    .map(skill => dropEmpty({
    id: Number(skill.id),
    n: skill.name || "",
    job: Number(skill.jobId),
    jobName: skill.jobName || "",
    group: skill.jobGroup || "",
    adv: skill.advancement || "",
    max: skill.maxLevel ?? undefined,
    desc: skill.description || undefined,
    formula: skill.formula || undefined,
    labels: skill.valueLabels || undefined,
    levels: (skill.levels || []).map(level => level.values || {}),
  }));
  return { list };
}

/* ------------------------------------------------------------ 練功索引 */

/**
 * 每張圖一列練功資料。
 *
 * 刻意不輸出「每小時經驗」這種數字：那需要知道玩家的清怪速度，我們不知道，
 * 硬算出來會是一分鐘上百萬經驗這種假數字。這裡只給可驗證的事實——
 * 一輪清完的總經驗、刷怪點數、回生秒數——外加一個純粹用來排序的密度值 eff，
 * 前端會把它換算成同等級帶內的相對指數再顯示。
 */
function buildTraining(maps, v83, monsters) {
  const rows = [];
  for (const [key, raw] of Object.entries(v83.maps)) {
    const mapId = Number(key);
    const record = maps.records[mapId];
    // 沒有中文名的地圖不進推薦——玩家在遊戲裡找不到它
    if (!record || !record.zh || !raw.m?.length) continue;

    let totalSpawn = 0;
    let density = 0;
    let expPerClear = 0;
    let hpPerClear = 0;
    let levelWeighted = 0;
    let respawnWeighted = 0;
    let minLevel = Infinity;
    let maxLevel = -Infinity;
    let unknownSpawn = 0;
    const mobs = [];

    for (const [mobId, count, mobTime] of raw.m) {
      const monster = monsters.byId.get(mobId);
      if (!monster || !monster.lv) {
        unknownSpawn += count;
        continue;
      }
      const respawn = mobTime > 0 ? mobTime : DEFAULT_RESPAWN_SECONDS;
      totalSpawn += count;
      expPerClear += (monster.exp || 0) * count;
      hpPerClear += (monster.hp || 0) * count;
      density += ((monster.exp || 0) * count) / respawn;
      levelWeighted += monster.lv * count;
      respawnWeighted += respawn * count;
      minLevel = Math.min(minLevel, monster.lv);
      maxLevel = Math.max(maxLevel, monster.lv);
      mobs.push([mobId, count, mobTime || 0]);
    }
    if (!totalSpawn || !expPerClear) continue;

    rows.push({
      m: mapId,
      sp: totalSpawn,
      exp1: expPerClear,
      hp: hpPerClear,
      // 排序用的密度值：經驗 ÷ 回生秒數。不是每秒經驗，只有相對大小有意義。
      eff: Math.round(density * 100) / 100,
      resp: Math.round(respawnWeighted / totalSpawn),
      lv: Math.round(levelWeighted / totalSpawn),
      lvMin: minLevel,
      lvMax: maxLevel,
      // 這張圖有多少刷怪點是 Artale 圖鑑查不到的怪，UI 要照實標
      unk: unknownSpawn || undefined,
      mobs: mobs.sort((a, b) => b[1] - a[1]),
    });
  }
  for (const row of rows) if (row.unk === undefined) delete row.unk;
  return rows.sort((a, b) => b.eff - a.eff);
}

/* ------------------------------------------------------------ 打寶索引 */

/**
 * 道具 → 會掉的怪 → 怪出沒的地圖。
 * 沒有官方掉率，所以排序依據是刷怪密度與同圖目標數，也就是「一趟收最多」。
 */
function buildFarmingIndex(items, monsters, maps) {
  const byItem = {};
  for (const item of items.list) {
    const dropperIds = item.dm || [];
    if (!dropperIds.length) continue;
    const perMap = new Map();
    for (const monsterId of dropperIds) {
      const monster = monsters.byId.get(monsterId);
      if (!monster) continue;
      const spawns = monster.sp?.length
        ? monster.sp.map(([mapId, count]) => [mapId, count])
        : (monster.maps || []).map(mapId => [mapId, 0]);
      for (const [mapId, count] of spawns) {
        if (!maps.records[mapId]?.zh) continue;
        const bucket = perMap.get(mapId) || { mobs: [], spawn: 0 };
        bucket.mobs.push(monsterId);
        bucket.spawn += count;
        perMap.set(mapId, bucket);
      }
    }
    if (!perMap.size) continue;
    byItem[item.id] = [...perMap.entries()]
      .sort((a, b) => b[1].spawn - a[1].spawn || b[1].mobs.length - a[1].mobs.length)
      .slice(0, 30)
      .map(([mapId, bucket]) => [mapId, bucket.spawn, bucket.mobs]);
  }
  return byItem;
}

/* ------------------------------------------------------------ 搜尋索引 */

function buildSearch({ monsters, items, quests, skills, maps }) {
  const rows = [];
  for (const monster of monsters.list) {
    if (monster.un) continue;
    rows.push(["m", monster.id, monster.n, monster.lv ?? 0]);
  }
  for (const item of items.list) {
    if (item.un) continue;
    rows.push(["i", item.id, item.n, item.c]);
  }
  for (const quest of quests.list) rows.push(["q", quest.id, quest.n, quest.minLv ?? 0]);
  for (const skill of skills.list) rows.push(["s", skill.id, skill.n, skill.jobName]);
  for (const [key, record] of Object.entries(maps.records)) {
    if (!record.zh) continue;
    rows.push(["p", Number(key), record.zh, record.st || ""]);
  }
  return rows;
}

main();
