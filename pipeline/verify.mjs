/**
 * 產出檢查。
 *
 * 存在的理由很具體：這條管線出過一次「打寶索引整包是空的」的包，
 * build 照樣跑完、檔案照樣寫出來，是我後來手動看數字才發現。
 * 所以每次重建完都要跑這支，壞掉就讓 CI 紅燈，不要靜靜地把空資料推上線。
 */
import fs from "node:fs";
import path from "node:path";
import { readJson } from "./lib/http.mjs";

const OUT = path.resolve(import.meta.dirname, "..", "public", "data");

const failures = [];
const notes = [];

/**
 * 各地區的代表地圖。
 * 客戶端會在改版前先替下一批地區補上中文名（1.15 就先放了冰原雪域與廢礦），
 * 所以「有中文名」不等於已開放。這裡用具體的地圖編號再把關一次：
 * 地區還不在 meta.release.mapRegions 裡，它的地圖就不該帶中文名出現在站上。
 */
const REGION_SENTINELS = {
  冰原雪域: [200020000 /* 雲彩公園Ⅱ */, 200080200 /* 天空之城塔<20層> */, 211040100 /* 冰雪峽谷Ⅰ */],
  廢礦: [211041500 /* 廢棄礦坑Ⅰ */, 280030000 /* 殘暴炎魔祭壇 */],
  日本: [800020400 /* 江戶村 彎曲地獄路 */],
};

/**
 * 各版本合理的數量範圍（量自實際建置結果再留餘裕）。
 * V001：怪 73、任務 405、技能 373、獎勵 502 列。
 * V002（用客戶端 1.15.2 預建）：怪 115、任務 436、技能 527、獎勵 513 列。
 * 10/15 的客戶端會再加天空之城、冰原雪域的任務，上限放寬，免得改版當天被門檻擋下來。
 */
const EXPECTED = {
  V001: { monsters: [50, 150], quests: [250, 450], skills: [250, 450], rewardRows: [150, 600] },
  V002: { monsters: [90, 250], quests: [380, 900], skills: [450, 900], rewardRows: [150, 1500] },
};
const ADVANCEMENT = ["初心者", "一轉", "二轉", "三轉", "四轉"];

function check(label, condition, detail = "") {
  if (condition) notes.push(`  ok   ${label}${detail ? ` — ${detail}` : ""}`);
  else failures.push(`  FAIL ${label}${detail ? ` — ${detail}` : ""}`);
}

function main() {
  const meta = readJson(path.join(OUT, "meta.json"));
  const maps = readJson(path.join(OUT, "maps.json"));
  const graph = readJson(path.join(OUT, "graph.json"));
  const monsters = readJson(path.join(OUT, "monsters.json"));
  const items = readJson(path.join(OUT, "items.json"));
  const quests = readJson(path.join(OUT, "quests.json"));
  const skills = readJson(path.join(OUT, "skills.json"));
  const training = readJson(path.join(OUT, "training.json"));
  const farming = readJson(path.join(OUT, "farming.json"));
  const search = readJson(path.join(OUT, "search.json"));

  const release = meta?.release ?? {};
  const expected = EXPECTED[release.version];
  const advLabel = ADVANCEMENT[release.maxAdvancementOrder] ?? `${release.maxAdvancementOrder} 轉`;
  const within = (value, [min, max]) => value >= min && value <= max;
  check("meta 有遊戲版本", Boolean(meta?.gameVersion), String(meta?.gameVersion));
  check("版本有對應的檢查門檻", Boolean(expected), `${release.version}（pipeline/verify.mjs 的 EXPECTED）`);
  check(`怪物數量合理（${release.version} 已開放）`, within(monsters?.length, expected?.monsters ?? [0, -1]), `${monsters?.length} 隻`);
  check("道具數量合理", items?.length >= 10000, `${items?.length} 個`);
  check(`任務數量合理（${release.version} 已開放）`, within(quests?.length, expected?.quests ?? [0, -1]), `${quests?.length} 個`);
  check(`技能數量合理（到${advLabel}）`, within(skills?.length, expected?.skills ?? [0, -1]), `${skills?.length} 個`);
  check("地圖數量合理", Object.keys(maps ?? {}).length >= 5000, `${Object.keys(maps ?? {}).length} 張`);

  const edges = Object.values(graph ?? {}).reduce((sum, list) => sum + list.length, 0);
  check("傳送門邊數合理", edges >= 3000, `${edges} 條`);

  check("練功索引非空", training?.length >= 120, `${training?.length} 張圖`);
  check("打寶索引非空", Object.keys(farming ?? {}).length >= 500, `${Object.keys(farming ?? {}).length} 個道具`);
  check("搜尋索引非空", search?.length >= 8000, `${search?.length} 筆`);

  // 每筆練功資料的地圖都要在地圖表裡，不然前端會顯示「地圖 12345」
  const orphanTraining = (training ?? []).filter(row => !maps[String(row.m)]).length;
  check("練功索引的地圖都查得到", orphanTraining === 0, `${orphanTraining} 筆孤兒`);

  // 已開放內容判準：練功地圖必須全部有中文名，沒有中文名代表那張圖還沒開放
  const named = (training ?? []).filter(row => maps[String(row.m)]?.zh).length;
  check("練功地圖全部有中文名", named === (training?.length ?? 0), `${named}/${training?.length}`);

  const openRegions = meta?.release?.mapRegions ?? [];
  check("meta 有列出已開放的地區", openRegions.length > 0, openRegions.join("、"));
  for (const [region, ids] of Object.entries(REGION_SENTINELS)) {
    if (openRegions.includes(region)) {
      // 反過來：開了的地區，代表地圖（扣掉版本設定排除的）要真的收進來，
      // 免得上游改了地區分類、整片地圖被擋掉卻沒人發現
      const wanted = ids.filter(id => !(meta?.release?.excludeMaps ?? []).includes(id));
      const missing = wanted.filter(id => !maps?.[String(id)]?.zh);
      check(`已開放的${region}有收進來`, missing.length === 0,
        missing.length ? `缺：${missing.join("、")}` : `${wanted.length} 張代表地圖都有中文名`);
      continue;
    }
    const leaked = ids.filter(id => maps?.[String(id)]?.zh);
    check(`未開放的${region}沒有被當成已開放`, leaked.length === 0,
      leaked.length ? `漏進來：${leaked.map(id => `${id} ${maps[String(id)].zh}`).join("、")}` : `${ids.length} 張代表地圖都沒有中文名`);
  }

  // 地區開了但這張圖不開（V002 的殘暴炎魔祭壇）：不能帶中文名，也不能標成「名稱待更新」
  const excludedLeaks = (release.excludeMaps ?? []).filter(id => maps?.[String(id)]?.zh || maps?.[String(id)]?.op);
  check("版本設定排除的地圖沒有漏出來", excludedLeaks.length === 0,
    excludedLeaks.length ? `漏進來：${excludedLeaks.join("、")}` : `${(release.excludeMaps ?? []).length} 張`);

  // 新開放的地區：村莊要有名稱（不然站上會把天空之城講成「未開放地圖」），而且走得通
  if (openRegions.includes("冰原雪域")) {
    for (const [id, name] of [[200000000, "天空之城"], [211000000, "冰原雪域"]]) {
      check(`${name}村莊有名稱`, Boolean(maps?.[String(id)]?.zh), maps?.[String(id)]?.zh || "空白");
    }
    check("天空之城走得到冰原雪域", routeExists(graph, 200000000, 211000000, 30), "經天空之城塔 1–20 層");
  }

  // 站上不該出現任何英文地圖名
  const english = Object.values(maps ?? {}).filter(map => map.en).length;
  check("地圖資料不含英文名", english === 0, `${english} 筆`);

  // 開放範圍：不該有超過等級上限或三轉以上的內容
  const cap = meta?.release?.levelCap ?? 100;
  const overCap = (quests ?? []).filter(quest => (quest.minLv ?? 0) > cap).length;
  check(`任務都在 Lv.${cap} 以內`, overCap === 0, `${overCap} 個超出`);
  const overLevelMob = (monsters ?? []).filter(monster => (monster.lv ?? 0) > cap).length;
  check(`怪物都在 Lv.${cap} 以內`, overLevelMob === 0, `${overLevelMob} 隻超出`);

  // 走一條已知路線：弓箭手村 → 弓箭手訓練場Ⅰ 應該一步到位
  check("已知路線走得通", routeExists(graph, 100000000, 104040000, 3),
    "弓箭手村 → 弓箭手訓練場Ⅰ");
  // 多段路線：勇士之村 → 奇幻村
  check("多段路線走得通", routeExists(graph, 102000000, 105040300, 12),
    "勇士之村 → 奇幻村");

  const monsterIds = new Set((monsters ?? []).map(monster => monster.id));
  const badDrop = (items ?? []).filter(item => item.dm?.some(id => !monsterIds.has(id))).length;
  check("道具的掉落來源都指得到怪", badDrop === 0, `${badDrop} 個道具有壞掉的來源`);

  // 上游 1.15 起把同名道具併成一筆（mergedIds），舊編號不再出現在道具表。
  // 怪物掉落與任務道具若還指著舊編號，前端會顯示成查不到的道具
  const itemIds = new Set((items ?? []).map(item => item.id));
  const badMobDrops = (monsters ?? []).flatMap(monster => (monster.drops ?? []).filter(id => !itemIds.has(id)));
  check("怪物掉落都指得到道具", badMobDrops.length === 0, `${badMobDrops.length} 筆指不到${badMobDrops.length ? `（${badMobDrops.slice(0, 5).join("、")}）` : ""}`);
  const badQuestItems = (quests ?? []).flatMap(quest =>
    ["needItems", "startItems", "rewardItems", "startGiven"].flatMap(key => (quest[key] ?? []).filter(row => !itemIds.has(row.id)).map(row => row.id)));
  check("任務道具都指得到道具", badQuestItems.length === 0, `${badQuestItems.length} 筆指不到${badQuestItems.length ? `（${badQuestItems.slice(0, 5).join("、")}）` : ""}`);

  const withSpawn = (monsters ?? []).filter(monster => monster.sp?.length).length;
  check("怪物有刷怪點資料的比例", withSpawn / Math.max(monsters?.length ?? 1, 1) >= 0.7,
    `${withSpawn}/${monsters?.length}`);

  // 任務細節曾經整批漏掉（texts 被當成物件而不是陣列），加上檢查避免再犯
  const withTexts = (quests ?? []).filter(quest => Array.isArray(quest.texts) && quest.texts.length).length;
  check("任務有敘述的比例", withTexts / Math.max(quests?.length ?? 1, 1) >= 0.9, `${withTexts}/${quests?.length}`);
  const withMobs = (quests ?? []).filter(quest => quest.needMobs?.length).length;
  check("有打怪需求的任務", withMobs >= 30, `${withMobs} 個`);
  const beginnerOnly = (quests ?? []).filter(quest => quest.jobs?.length === 1 && quest.jobs[0] === 0).length;
  check("初心者專屬任務有被標記", beginnerOnly >= 40, `${beginnerOnly} 個`);
  const jobs = readJson(path.join(OUT, "jobs.json")) ?? [];
  const advJobs = jobs.filter(job => job.advOrder > release.maxAdvancementOrder).length;
  check(`職業選單只到${advLabel}`, advJobs === 0, `${advJobs} 個超出`);
  if (release.maxAdvancementOrder >= 3) {
    const thirdJobs = jobs.filter(job => job.advOrder === 3).length;
    check("三轉職業有收錄", thirdJobs >= 12, `${thirdJobs} 個`);
  }
  const island = (quests ?? []).filter(quest => quest.island).length;
  check("楓之島任務有被標記", island >= 40, `${island} 個`);
  // 獎勵清單裡混著 action=remove（完成時收走的道具），曾經被當成獎勵列出來
  const rewardRows = (quests ?? []).reduce((sum, quest) => sum + (quest.rewardItems?.length ?? 0), 0);
  check("獎勵道具沒把收走的算進去", within(rewardRows, expected?.rewardRows ?? [0, -1]), `${rewardRows} 列`);
  const randomRows = (quests ?? []).reduce(
    (sum, quest) => sum + (quest.rewardItems?.filter(item => item.rand).length ?? 0), 0);
  check("隨機獎勵有被標記", randomRows >= 50, `${randomRows} 列`);

  const priced = (items ?? []).filter(item => item.price).length;
  check("道具有商店價格的筆數", priced >= 300, `${priced} 個`);

  console.log("=== 資料檢查 ===");
  for (const line of notes) console.log(line);
  if (failures.length) {
    console.log("");
    for (const line of failures) console.log(line);
    console.error(`\n${failures.length} 項檢查未通過，資料不要上線。`);
    process.exit(1);
  }
  console.log("\n全部通過。");
}

function routeExists(graph, from, to, maxHops) {
  const visited = new Set([from]);
  let frontier = [from];
  for (let depth = 0; depth < maxHops; depth += 1) {
    const next = [];
    for (const current of frontier) {
      for (const [target] of graph[String(current)] || []) {
        if (target === to) return true;
        if (visited.has(target)) continue;
        visited.add(target);
        next.push(target);
      }
    }
    if (!next.length) return false;
    frontier = next;
  }
  return false;
}

main();
