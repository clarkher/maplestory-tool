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
import { WEAPON_TYPES } from "./lib/gear.mjs";
import { avatarCoverage, MIN_DRAWABLE_RATIO as AVATAR_MIN_RATIO, MIN_SHOP_PRICED as AVATAR_MIN_PRICED, SLOT_KEYS as AVATAR_SLOT_KEYS } from "./lib/avatar.mjs";
import { HELD_BACK_MAPS, OFFICIAL_MAP_NAMES } from "./lib/map-names.mjs";
import { missingFrames } from "./lib/monster-frames.mjs";
import { NPC_WARPS } from "./lib/npc-warps.mjs";
import { UNSURE, checkDoors } from "./lib/tw-doors.mjs";
import { officialNoteStatus, OFFICIAL_SKILL_NOTES } from "./lib/official-skill-notes.mjs";

const OUT = path.resolve(import.meta.dirname, "..", "public", "data");

const failures = [];
const notes = [];

/**
 * 各地區的代表地圖。
 * 客戶端會在改版前先替下一批地區補上中文名（1.15 就先放了冰原雪域與廢礦），
 * 所以「有中文名」不等於已開放。這裡用具體的地圖編號再把關一次：
 * 地區還不在 meta.release.mapRegions 裡，它的地圖就不該帶中文名出現在站上。
 * 地區開放後同一組地圖改成「要出現」的檢查。
 */
const REGION_SENTINELS = {
  冰原雪域: [200020000 /* 雲彩公園Ⅱ */, 200080200 /* 天空之城塔<20層> */, 211040100 /* 冰雪峽谷Ⅰ */],
  // 10/16～12/17 廢礦後半部擋著（lib/map-names.mjs 的 HELD_BACK_MAPS），12/17 薪火開放後試煉的洞穴、殘暴炎魔祭壇也要看得到
  廢礦: [211041500 /* 廢棄礦坑Ⅰ */, 211040300 /* 尖銳的絕壁Ⅰ */, 211042200 /* 試煉的洞穴3 */, 280030000 /* 殘暴炎魔祭壇 */],
  日本: [800020400 /* 江戶村 彎曲地獄路 */],
};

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
  const buyQuests = readJson(path.join(OUT, "buy-quests.json"));

  check("meta 有遊戲版本", Boolean(meta?.gameVersion), String(meta?.gameVersion));
  check("怪物數量合理（僅已開放）", monsters?.length >= 100 && monsters?.length <= 157, `${monsters?.length} 隻`);
  check("道具數量合理", items?.length >= 10000, `${items?.length} 個`);

  // 前端一律載 /assets/monster_frames/<id>.png。2026-10-22 上游讓 6300001 變形雪吉拉 借用 6300000.png，沒有自己的檔，
  // 查資料、掉落來源、計算機全是壞圖；建置會補一張（lib/monster-frames.mjs），補不到（上游指的檔也不在）就擋下自動更新
  const frameDir = path.join(OUT, "..", "assets", "monster_frames");
  const frameFiles = fs.existsSync(frameDir) ? fs.readdirSync(frameDir) : [];
  const noFrame = missingFrames(monsters ?? [], frameFiles);
  check("每隻怪物都有圖（monster_frames/<id>.png）", noFrame.length === 0, noFrame.length ? `缺圖：${noFrame.map(monster => `${monster.id} ${monster.n}`).join("、")}` : `${monsters?.length} 隻都有`);
  check("任務數量合理（僅已開放）", quests?.length >= 348 && quests?.length <= 545, `${quests?.length} 個`);
  // 前置照上游的狀態分（lib/quest-fields.mjs）：上游哪天不帶狀態，全部會變成「不能接過」，卡片跟排序都少了前置
  const preFinish = (quests ?? []).flatMap(quest => (quest.pre ?? []).filter(id => !quest.preDoing?.includes(id))).length;
  const preDoing = (quests ?? []).flatMap(quest => quest.preDoing ?? []).length;
  const preNot = (quests ?? []).flatMap(quest => quest.preNot ?? []).length;
  check("任務前置三種都有（要先完成／要進行中／不能接過）", preFinish >= 250 && preDoing >= 10 && preNot >= 10, `${preFinish}／${preDoing}／${preNot}`);
  // 拍賣買齊就能交的任務（/plan/buy）：2026-10-24 上游 2.0.0 是 100 個
  const questById = new Map((quests ?? []).map(quest => [quest.id, quest]));
  const buyIds = buyQuests?.quests ?? [];
  const buyBad = buyIds.filter(id => !questById.get(id)?.needItems?.length || questById.get(id)?.needMobs?.length);
  check("拍賣買齊就能交的任務數量合理", buyIds.length >= 60 && buyIds.length <= 200, `${buyIds.length} 個`);
  check("拍賣買齊就能交的任務都在任務表、都要交道具、都不用打怪", buyBad.length === 0, buyBad.length ? buyBad.slice(0, 5).join("、") : `${buyIds.length} 個`);
  // 2026-10-06 技能改成只收經典版實際存在的職業（lib/classic-jobs.mjs），上限跟著從 659 降下來；
  // 範圍公式不變：[floor(實際數×0.8), ceil(實際數×1.25)]，實際數基準是當時重建出來的 242 筆
  check("技能數量合理（僅經典版職業，到三轉）", skills?.length >= 193 && skills?.length <= 303, `${skills?.length} 個`);

  // 技能卡上看得到的字（說明、沒有代號的效果樣板、每一級的原文）不准有「#」。上游清遊戲的顏色標記清不乾淨
  // （2026-10-08 查到 81 個說明殘留「#」，pipeline/lib/skill-text.mjs 清掉了），之後若出現 #c 這種清不掉的，擋下自動更新。
  // 有代號的樣板（消耗MP#mpCon）卡片不會直接放，改放滿級那一級的原文（src/lib/skill-view.ts），所以不算
  const TOKEN = /#[A-Za-z]/;
  const leaked = (skills ?? []).filter(skill =>
    [skill.desc, TOKEN.test(skill.formula ?? "") ? "" : skill.formula, ...Object.values(skill.levelText ?? {})].some(text => text?.includes("#")),
  );
  check("技能卡上的字沒有「#」（說明、效果、每一級的原文）", leaked.length === 0, leaked.slice(0, 5).map(skill => `${skill.id} ${skill.n}`).join("、"));

  // 官方公告改了、遊戲說明還沒跟上的那行（脫離戰場 1.5 秒）：要嘛卡片有這行，要嘛說明已經是新數字；
  // 兩個都不是＝上游換了說明的寫法，這行默默不見、說明其實還是舊的（lib/official-skill-notes.mjs）
  const lostNotes = Object.keys(OFFICIAL_SKILL_NOTES).map(Number).filter(id => {
    const skill = (skills ?? []).find(entry => entry.id === id);
    return !skill || (!skill.note && officialNoteStatus(id, skill.desc) !== "fixed");
  });
  check("官方公告改了的技能，卡片有那一行或說明已經改好", lostNotes.length === 0, lostNotes.length ? lostNotes.join("、") : `${Object.keys(OFFICIAL_SKILL_NOTES).length} 個`);

  // 傷害計算機要用的欄位（熟練度 M、物理攻擊力 damage、魔攻 mad）：前一版每一級都有的，這一版也要每一級都有。
  // 2026-10-15 上游 2.0.0 漏抽熟練度，36 個技能整列數值不見、計算機算錯，上面那條「#」抓不到（沒數值的級數不放原文）。
  // 前一版＝data/upstream-fallback/skills.json（buildSkills 拿它補漏抽的欄位，見 lib/skill-fallback.mjs）；補不回來的就擋下自動更新
  const CALC_FIELDS = ["M", "damage", "mad"];
  const before = readJson(path.join(import.meta.dirname, "..", "data", "upstream-fallback", "skills.json"), { skills: {} }).skills;
  const lostCalc = (skills ?? []).flatMap(skill => {
    const prev = before[skill.id];
    if (!prev || prev.levels.length !== skill.levels?.length) return [];
    const fields = CALC_FIELDS.filter(field => prev.levels.every(values => field in values));
    const missing = fields.filter(field => skill.levels.some(values => !(field in (values ?? {}))));
    return missing.length ? [`${skill.id} ${skill.n}（${missing.join("、")}）`] : [];
  });
  check("傷害計算機要的技能數值沒有少（熟練度、攻擊力、魔攻）", lostCalc.length === 0, lostCalc.length ? lostCalc.slice(0, 8).join("、") : `${Object.keys(before).length} 個技能比過`);
  check("地圖數量合理", Object.keys(maps ?? {}).length >= 5000, `${Object.keys(maps ?? {}).length} 張`);

  const edges = Object.values(graph ?? {}).reduce((sum, list) => sum + list.length, 0);
  check("傳送門邊數合理", edges >= 3000, `${edges} 條`);

  check("練功索引非空", training?.length >= 220 && training?.length <= 345, `${training?.length} 張圖`);

  // 出怪要用台服客戶端：冰獨眼獸洞穴Ⅱ在台服是冰獨眼獸，v83 是赤龍（2026-10-05 玩家在畫面上抓到）
  const coldEye = training?.find(row => row.m === 105090100);
  check(
    "冰獨眼獸洞穴Ⅱ 用台服出怪（冰獨眼獸，不是赤龍）",
    Boolean(coldEye) && coldEye.mobs.some(([id]) => id === 4230100) && !coldEye.mobs.some(([id]) => id === 6130100),
  );
  // 已開放地圖的出怪幾乎都來自台服客戶端（2026-10-05：207 張，v83 1 張）。掉到 180 以下代表上游
  // maps-data.js 格式變了、刷怪點讀不到，整批悄悄退回 v83——那會把 110 張圖的出怪換回錯的
  const fromClient = meta?.spawnSource?.client ?? 0;
  check("已開放地圖的出怪大多用台服客戶端", fromClient >= 180, `${fromClient} 張（v83 ${meta?.spawnSource?.v83 ?? "?"} 張）`);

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
    const named = ids.filter(id => maps?.[String(id)]?.zh);
    if (openRegions.includes(region)) {
      check(`已開放的${region}有出現`, named.length === ids.length, `${named.length}/${ids.length} 張代表地圖有中文名`);
    } else {
      check(`未開放的${region}沒有被當成已開放`, named.length === 0,
        named.length ? `漏進來：${named.map(id => `${id} ${maps[String(id)].zh}`).join("、")}` : `${ids.length} 張代表地圖都沒有中文名`);
    }
  }

  // 官方公告過、但客戶端還沒補中文名的城鎮（Task 10b 補缺表）：要用公告的地名，不是空白或別的字
  // 地區開了、官方還沒開的圖（廢礦後半部）不准帶中文名上站、不准進練功推薦
  const trainingIds = new Set((training ?? []).map(row => row.m));
  const leakedHeld = [...HELD_BACK_MAPS].filter(([id]) => maps?.[String(id)]?.zh || trainingIds.has(id)).map(([id, name]) => `${id} ${name}`);
  check("官方還沒開的圖沒有上站（廢礦後半部）", leakedHeld.length === 0, leakedHeld.length ? `漏進來：${leakedHeld.join("、")}` : `${HELD_BACK_MAPS.size} 張都擋著`);

  for (const [id, entry] of Object.entries(OFFICIAL_MAP_NAMES)) {
    check(`補缺的城鎮有官方地名：${entry.name}`, maps?.[id]?.zh === entry.name, `地圖 ${id} 目前是「${maps?.[id]?.zh ?? ""}」`);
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

  // 已開放的練功圖都要有城鎮走得到（不管等級）：v1.01 code review 第 5 項——冰雪峽谷Ⅱ往上是 NPC 傑夫送，傳送門資料沒有，
  // 尖銳的絕壁到廢棄礦坑Ⅳ 16 張整區走不到，主推不推、首頁不給帶我去，建置照樣綠（lib/npc-warps.mjs 補上）。
  // 下面這幾張傳送門本來就走不到（2026-10-16 查過）：組隊任務的關卡、地鐵三號線工地的車庫、隱藏地圖
  const NOT_BY_PORTAL = new Set([
    103000804, 103000805, // 組隊訓練場<最後階段>、<獎金地點>
    910340500, 910340600, // 第一次同行<最後的關隘>、<獎勵>
    103000902, 103000905, 103000909, // 三號線1～3號車庫
    910010200, 912000000, // 肥肥村莊、秘密場所
    280020000, // 火山的氣息<第1階段>：殘暴炎魔前置（阿杜比斯的試煉）的關卡，找阿杜比斯傳進去（12/17 薪火開放）
  ]);
  const fromTowns = reachableFromTowns(graph, maps);
  const stranded = (training ?? []).filter(row => !fromTowns.has(row.m) && !NOT_BY_PORTAL.has(row.m)).map(row => `${row.m} ${maps[String(row.m)]?.zh ?? ""}`);
  check("已開放的練功圖都有城鎮走得到", stranded.length === 0,
    stranded.length ? `走不到：${stranded.slice(0, 8).join("、")}${stranded.length > 8 ? ` 等 ${stranded.length} 張` : ""}` : `${(training?.length ?? 0) - NOT_BY_PORTAL.size} 張`);

  // 傳送門圖拿台服客戶端對過（lib/tw-doors.mjs）：建好的圖裡不准還有台服沒有的門（玩家回報：可疑的山丘找不到傳送點）。
  // 上游原始檔不在（只重跑驗證）就跳過
  const rawArtale = readJson(path.resolve(import.meta.dirname, "..", "data", "raw", "artale.json"), null);
  const rawV83 = readJson(path.resolve(import.meta.dirname, "..", "data", "raw", "v83-maps.json"), null);
  if (rawArtale && rawV83) {
    const { gone } = checkDoors(plainDoors(graph), { v83Maps: rawV83.maps, upstreamMaps: rawArtale.maps, isOpen: id => Boolean(maps?.[String(id)]?.zh) });
    check("導航沒有用到台服沒有的門", gone.length === 0,
      gone.length ? gone.slice(0, 8).map(([from, to, name]) => `${maps[String(from)].zh}→${maps[String(to)].zh}（${name}）`).join("、") : "跟台服客戶端對過");
  }
  const noEntry = Object.keys(maps ?? {}).filter(id => maps[id].ne).map(Number);
  const pushed = (training ?? []).filter(row => noEntry.includes(row.m)).map(row => row.m);
  check("進不去的圖沒有被推薦去練功", pushed.length === 0, `找不到入口：${noEntry.map(id => maps[String(id)].zh).join("、") || "沒有"}`);

  // 有等級門檻的 NPC 傳送（傑夫 50 等）：傳送門圖裡那條要帶著門檻、送到的那張圖要標等級（maps.json 的 g）。
  // 上游哪天補上同兩張圖的真門，傑夫那條會被門蓋掉、門檻跟著不見，路線照樣通、上面那條擋不到（code review）
  const lostGates = NPC_WARPS.filter(warp => warp.minLevel !== undefined).filter(warp => {
    const edge = (graph?.[String(warp.from)] ?? []).find(([to]) => to === warp.to);
    return edge?.[4] !== warp.minLevel || maps?.[String(warp.to)]?.g !== warp.minLevel;
  }).map(warp => `${warp.from}→${warp.to}`);
  check("NPC 傳送的等級門檻還在（傳送門圖跟地圖的等級都有）", lostGates.length === 0, lostGates.length ? `不見了：${lostGates.join("、")}` : `${NPC_WARPS.length} 條`);

  const monsterIds = new Set((monsters ?? []).map(monster => monster.id));
  const badDrop = (items ?? []).filter(item => item.dm?.some(id => !monsterIds.has(id))).length;
  check("道具的掉落來源都指得到怪", badDrop === 0, `${badDrop} 個道具有壞掉的來源`);

  // 上游 1.15 起把同名道具併成一筆（mergedIds），舊編號不再出現在道具表。
  // 怪物掉落與任務道具若還指著舊編號，前端會顯示成查不到的道具
  const itemIds = new Set((items ?? []).map(item => item.id));
  const badMobDrops = (monsters ?? []).flatMap(monster => (monster.drops ?? []).filter(id => !itemIds.has(id)));
  check("怪物掉落都指得到道具", badMobDrops.length === 0, `${badMobDrops.length} 筆指不到${badMobDrops.length ? `（${badMobDrops.slice(0, 5).join("、")}）` : ""}`);
  const badQuestItems = (quests ?? []).flatMap(quest =>
    ["needItems", "startItems", "startNone", "rewardItems", "startGiven"].flatMap(key => (quest[key] ?? []).filter(row => !itemIds.has(row.id)).map(row => row.id)));
  check("任務道具都指得到道具", badQuestItems.length === 0, `${badQuestItems.length} 筆指不到${badQuestItems.length ? `（${badQuestItems.slice(0, 5).join("、")}）` : ""}`);

  const withSpawn = (monsters ?? []).filter(monster => monster.sp?.length).length;
  check("怪物有刷怪點資料的比例", withSpawn / Math.max(monsters?.length ?? 1, 1) >= 0.7,
    `${withSpawn}/${monsters?.length}`);

  // 屬性抗性：怪物卡、火毒避抗火的圖、冰雷找怕冰雷的圖都靠它。上游整個 elemental.values 不見時
  // 每隻怪的 el 會靜靜清空、照樣建置成功。2026-10-07 重建出來 71 隻帶 el，下限抓 ×0.8 取整
  const withElemental = (monsters ?? []).filter(monster => monster.el).length;
  check("怪物有屬性抗性資料", withElemental >= Math.floor(71 * 0.8), `${withElemental} 隻`);

  // 任務細節曾經整批漏掉（texts 被當成物件而不是陣列），加上檢查避免再犯
  const withTexts = (quests ?? []).filter(quest => Array.isArray(quest.texts) && quest.texts.length).length;
  check("任務有敘述的比例", withTexts / Math.max(quests?.length ?? 1, 1) >= 0.9, `${withTexts}/${quests?.length}`);
  const withMobs = (quests ?? []).filter(quest => quest.needMobs?.length).length;
  check("有打怪需求的任務", withMobs >= 30, `${withMobs} 個`);
  const beginnerOnly = (quests ?? []).filter(quest => quest.jobs?.length === 1 && quest.jobs[0] === 0).length;
  check("初心者專屬任務有被標記", beginnerOnly >= 40, `${beginnerOnly} 個`);
  // 開放到第幾轉看 meta.release.maxAdvancementOrder（V002 是三轉），避免下次改版又漏改這裡的硬編碼
  const maxAdv = meta?.release?.maxAdvancementOrder ?? 2;
  const advLabel = ["初心者", "一轉", "二轉", "三轉", "四轉"][maxAdv] ?? `第 ${maxAdv} 轉`;
  const advJobs = (readJson(path.join(OUT, "jobs.json")) ?? []).filter(job => job.advOrder > maxAdv).length;
  check(`職業選單只到${advLabel}`, advJobs === 0, `${advJobs} 個超過放行範圍`);
  const island = (quests ?? []).filter(quest => quest.island).length;
  check("楓之島任務有被標記", island >= 40, `${island} 個`);
  // 獎勵清單裡混著 action=remove（完成時收走的道具），曾經被當成獎勵列出來
  const rewardRows = (quests ?? []).reduce((sum, quest) => sum + (quest.rewardItems?.length ?? 0), 0);
  check("獎勵道具沒把收走的算進去", rewardRows > 150 && rewardRows < 600, `${rewardRows} 列`);
  const zeroRewards = (quests ?? []).filter(quest => quest.rewardItems?.some(item => item.c === 0)).map(quest => quest.id);
  check("獎勵道具沒有數量 0 的（那是要交的道具）", zeroRewards.length === 0, zeroRewards.join("、"));
  const randomRows = (quests ?? []).reduce(
    (sum, quest) => sum + (quest.rewardItems?.filter(item => item.rand).length ?? 0), 0);
  check("隨機獎勵有被標記", randomRows >= 50, `${randomRows} 列`);

  const priced = (items ?? []).filter(item => item.price).length;
  check("道具有商店價格的筆數", priced >= 300, `${priced} 個`);

  // 女神手鐲的「去哪拿」要有女神的痕跡組隊任務（2026-10-16 使用者選 7）。上游 2.0.0 22:04 版起道具來源自己有列 1203
  // （說明寫羽翼 40 個＋溫莉好感兌換），任務獎勵欄沒列手鐲——不要自己補進任務獎勵，那會變成每次通關都給
  const bracelet = (items ?? []).find(item => item.id === 1082232);
  check("女神手鐲的來源有女神的痕跡（任務 1203）", Boolean(bracelet?.qr?.includes("1203")), bracelet ? `qr：${(bracelet.qr ?? []).join("、") || "（空）"}` : "女神手鐲不在 items.json");

  // gear.json（能力值＋裝備＋衝卷卡）：2026-10-07 加上 NPC 合成來源後是武器 232 把、卷軸 106 種，
  // 下限抓實際數 ×0.8 取整，跟著遊戲資料變動留一點空間，掉太多代表解析壞了
  const gear = readJson(path.join(OUT, "gear.json"));
  check("武器數量合理", (gear?.weapons?.length ?? 0) >= Math.floor(232 * 0.8), `${gear?.weapons?.length ?? 0} 把`);
  const weaponTypesSeen = new Set((gear?.weapons ?? []).map(weapon => weapon.s));
  const missingWeaponTypes = WEAPON_TYPES.filter(type => !weaponTypesSeen.has(type));
  check("每種武器種類至少 1 把", missingWeaponTypes.length === 0, missingWeaponTypes.join("、"));
  check("卷軸數量合理", (gear?.scrolls?.length ?? 0) >= Math.floor(106 * 0.8), `${gear?.scrolls?.length ?? 0} 種`);

  // 衝卷模擬小檔（/plan/scroll）：解析壞了會少卷、少部位，或成功率／爆裝率跑出範圍
  const sim = readJson(path.join(OUT, "scroll-sim.json"), null);
  check("衝卷模擬小檔存在", Boolean(sim), sim ? "" : "缺 public/data/scroll-sim.json（npm run data:gear）");
  check("衝卷模擬卷軸數量合理", (sim?.scrolls?.length ?? 0) >= 300, `${sim?.scrolls?.length ?? 0} 種`);
  const simBadRate = (sim?.scrolls ?? []).filter(scroll => !Number.isInteger(scroll.rate) || scroll.rate < 1 || scroll.rate > 100);
  check("衝卷模擬成功率都在 1～100", simBadRate.length === 0, simBadRate.slice(0, 5).map(scroll => scroll.n).join("、"));
  const simBadBoom = (sim?.scrolls ?? []).filter(scroll => !(scroll.boom >= 0 && scroll.boom <= 1));
  check("衝卷模擬爆裝率都在 0～1", simBadBoom.length === 0, simBadBoom.slice(0, 5).map(scroll => scroll.n).join("、"));
  const simRateMismatch = (sim?.scrolls ?? []).filter(scroll => {
    const named = scroll.n.match(/(\d+)\s*%\s*$/);
    return named && Number(named[1]) !== scroll.rate;
  });
  const simNamedCount = (sim?.scrolls ?? []).filter(scroll => /\d+\s*%\s*$/.test(scroll.n)).length;
  check("衝卷模擬名字的成功率跟 rate 一致", simNamedCount > 0 && simRateMismatch.length === 0, simNamedCount === 0 ? "一筆名字帶 % 的都沒比到" : `${simNamedCount} 筆已比對` + (simRateMismatch.length ? "；不一致：" + simRateMismatch.slice(0, 5).map(scroll => scroll.n).join("、") : ""));
  check("衝卷模擬帽子對得到卷軸", (sim?.scrolls ?? []).filter(scroll => scroll.slot === "帽子").length > 0, `${(sim?.scrolls ?? []).filter(scroll => scroll.slot === "帽子").length} 種`);
  check("衝卷模擬白衣卷軸 2 種", (sim?.white?.length ?? 0) === 2, `${sim?.white?.length ?? 0} 種`);
  check("衝卷模擬白衣成功率是 10 跟 20", JSON.stringify((sim?.white ?? []).map(w => w.rate)) === "[10,20]", JSON.stringify((sim?.white ?? []).map(w => w.rate)));
  check("衝卷模擬可衝裝備數量合理", (sim?.equips?.length ?? 0) >= 1500, `${sim?.equips?.length ?? 0} 件`);

  // 紙娃娃小檔（/plan/avatar，lib/avatar.mjs）：髮型、臉型、膚色、12 類裝備都要有，比對過的裡面畫得出來的要占九成以上。
  // 「沒跟 maplestory.io 比對過」的不算進比例、只印件數——上游加新點裝時資料自動更新不能因此失敗（計數在 avatarCoverage）
  const avatar = readJson(path.join(OUT, "avatar.json"), null);
  check("紙娃娃小檔存在", Boolean(avatar), avatar ? "" : "缺 public/data/avatar.json（npm run data:gear）");
  check("紙娃娃髮型數量合理", (avatar?.hair?.length ?? 0) >= 400, `${avatar?.hair?.length ?? 0} 款`);
  check("紙娃娃臉型數量合理", (avatar?.face?.length ?? 0) >= 200, `${avatar?.face?.length ?? 0} 款`);
  check("紙娃娃膚色 8 種", (avatar?.skin?.length ?? 0) === 8, `${avatar?.skin?.length ?? 0} 種`);
  const avatarSlotCounts = AVATAR_SLOT_KEYS.map(k => [k, (avatar?.items ?? []).filter(i => i.k === k).length]);
  const avatarThin = avatarSlotCounts.filter(([, n]) => n < 20);
  check("紙娃娃 12 類裝備每類至少 20 件", avatarThin.length === 0, avatarThin.length ? avatarThin.map(([k, n]) => `${k} ${n}`).join("、") : avatarSlotCounts.map(([k, n]) => `${k} ${n}`).join("、"));
  // 商城價（pr）來自 items.json 的 sp；上游改版 sp 漏抽的話這裡會掉到門檻以下
  const avatarPriced = (avatar?.items ?? []).filter(i => i.pr).length;
  check("紙娃娃有商城價的件數合理", avatarPriced >= AVATAR_MIN_PRICED, `${avatarPriced} 件（門檻 ${AVATAR_MIN_PRICED}）`);
  // 凍結檔進版控，CI 一定有；不見了就當一件都沒比對過，比例是 0、擋下來
  const avatarMsio = readJson(path.resolve(import.meta.dirname, "..", "data", "raw", "msio-avatar.json"), null);
  const avatarCov = avatarCoverage(avatar, avatarMsio);
  check(
    `紙娃娃比對過的裡面畫得出來的比例 ≥ ${AVATAR_MIN_RATIO}`,
    avatarCov.ratio >= AVATAR_MIN_RATIO,
    avatarMsio
      ? `${avatarCov.drawable.total}／${avatarCov.compared.total}（${(avatarCov.ratio * 100).toFixed(1)}%，裝備＋髮型＋臉型）`
      : "缺 data/raw/msio-avatar.json（凍結檔，node pipeline/fetch-msio-avatar.mjs）",
  );
  const nc = avatarCov.notCompared;
  notes.push(`  --   紙娃娃還沒跟 maplestory.io 比對過 ${nc.total} 件（裝備 ${nc.items}、髮型 ${nc.hair}、臉型 ${nc.face}；只提示，不算失敗${nc.total ? "，重跑 node pipeline/fetch-msio-avatar.mjs 才畫得出來" : ""}）`);

  // 全幸要湊的裝備（kit）：buildKit 對找不到、不收錄、沒來源、卷軸對不上的整件略過並只警告，不會讓建置失敗。
  // 每日資料更新如果因此掉了一件（例如桑那服哪天被標成不收錄），敏捷少了一截，推薦的拳套會悄悄改變，
  // 畫面看起來一切正常——所以拿研究檔當標準，建出來的件數要跟研究檔寫的一樣多，少了就擋下來。研究檔不在就跳過。
  const researchGear = readJson(path.resolve(import.meta.dirname, "..", "data", "guides", "gear.json"), null);
  if (researchGear) {
    const sameJobs = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const kitMismatches = [];
    let kitRules = 0;
    for (const rule of researchGear.statRules ?? []) {
      if (!rule.kit) continue;
      kitRules += 1;
      const built = (gear?.rules ?? []).find(candidate => sameJobs(candidate.jobs, rule.jobs) && candidate.label === rule.label);
      const builtCount = built?.kit?.length ?? 0;
      if (builtCount !== rule.kit.length) {
        kitMismatches.push(`[${rule.jobs.join("、")}]「${rule.label}」研究檔 ${rule.kit.length} 件、建出來 ${builtCount} 件${built ? "" : "（rules 裡找不到這條）"}`);
      }
    }
    check("全幸要湊的裝備沒少件", kitMismatches.length === 0, kitMismatches.length ? kitMismatches.join("；") : `${kitRules} 條點法的件數都跟研究檔一樣`);
  }

  // 地圖、NPC 圖鑑（v1.24，lib/atlas.mjs）：每張圖、每個 NPC 各有一頁，空的或少一大截都要擋
  const atlasMaps = readJson(path.join(OUT, "atlas-maps.json")) ?? [];
  const atlasNpcs = readJson(path.join(OUT, "npcs.json")) ?? [];
  const atlasIndex = readJson(path.join(OUT, "atlas-index.json"));
  check("地圖圖鑑圖數合理", atlasMaps.length > 300, `${atlasMaps.length} 張`);
  check("NPC 圖鑑數量合理", atlasNpcs.length > 200, `${atlasNpcs.length} 個`);
  const emptyAtlasMaps = atlasMaps.filter(map => !map.mobs?.length && !map.npcs?.length && !map.doors?.length).map(map => map.id);
  check("地圖圖鑑每張圖都有怪、NPC 或門", emptyAtlasMaps.length === 0, emptyAtlasMaps.length ? emptyAtlasMaps.slice(0, 10).join("、") : "");
  const sampleMap = atlasMaps.find(map => map.id === 1020000);
  const sampleWood = sampleMap?.mobs?.find(mob => mob.id === 130100);
  const sampleTotal = (sampleMap?.mobs ?? []).reduce((sum, mob) => sum + mob.k, 0);
  check("地圖圖鑑樣本楓葉村東郊平原：4 種怪共 21 隻（木妖 7）、NPC 麥加、4 個門",
    sampleMap?.mobs?.length === 4 && sampleTotal === 21 && sampleWood?.k === 7
      && sampleMap.npcs.some(npc => npc.id === 12100) && sampleMap.doors.length === 4,
    sampleMap ? `${sampleMap.mobs.length} 種怪 ${sampleTotal} 隻、NPC ${sampleMap.npcs.map(npc => npc.n).join("、")}、門 ${sampleMap.doors.length} 個` : "找不到 1020000");
  // 地圖導航圈門用的小檔（v2.10，lib/go-doors.mjs）：空的話 /go 每一段都退回純文字
  const goDoorMaps = readJson(path.join(OUT, "go-doors.json")) ?? {};
  const sampleDoor = goDoorMaps["1020000"]?.d?.["1010000"]?.[0];
  check("地圖導航的門資料：圖數合理、樣本楓葉村東郊平原往楓葉村的門在 -216,93",
    Object.keys(goDoorMaps).length > 300 && sampleDoor?.[0] === -216 && sampleDoor?.[1] === 93,
    `${Object.keys(goDoorMaps).length} 張、樣本 ${sampleDoor ?? "找不到"}`);
  // 地圖頁的門、回城都會連 /db/maps/<id>：連過去的圖一定要有頁面
  const atlasIds = new Set(atlasMaps.map(map => map.id));
  const deadLinks = atlasMaps.flatMap(map => [
    ...map.doors.filter(door => !atlasIds.has(door.to)).map(door => `${map.id}→${door.to}`),
    ...(map.ret !== undefined && !atlasIds.has(map.ret) ? [`${map.id} 回城 ${map.ret}`] : []),
  ]);
  check("地圖圖鑑的門、回城都連得到有頁面的圖", deadLinks.length === 0, deadLinks.slice(0, 10).join("、"));
  const multiDoors = atlasMaps.reduce((sum, map) => sum + map.doors.filter(door => door.p.length >= 2).length, 0);
  check("地圖圖鑑同一個目的地多個門都有標座標", multiDoors > 0, `${multiDoors} 個門有 2 個以上座標`);
  // 名字有問號是上游抽不出字的亂碼（1022008「???? ?」）：每個都會變成一頁、進 sitemap
  const garbled = [
    ...atlasMaps.filter(map => /[?？]/.test(map.n)).map(map => `圖 ${map.id} ${map.n}`),
    ...atlasNpcs.filter(npc => /[?？]/.test(npc.n)).map(npc => `NPC ${npc.id} ${npc.n}`),
    ...atlasMaps.flatMap(map => map.npcs.filter(npc => /[?？]/.test(npc.n)).map(npc => `${map.id} 上的 NPC ${npc.id} ${npc.n}`)),
  ];
  check("地圖圖鑑的圖名、NPC 名沒有亂碼（問號）", garbled.length === 0, garbled.slice(0, 10).join("、"));
  // 野王這類上游沒有座標的怪，上游給 0,0：畫上去就是編一個位置
  const zeroMobs = atlasMaps.flatMap(map => map.mobs.filter(mob => mob.p.some(([x, y]) => x === 0 && y === 0)).map(mob => `${map.id} ${mob.n}`));
  check("地圖圖鑑的怪沒有畫在 0,0（沒有座標的只進清單）", zeroMobs.length === 0, zeroMobs.slice(0, 10).join("、"));
  const sameIds = (a, b) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
  check("圖鑑索引跟兩個檔的 id 一致",
    sameIds(atlasIndex?.maps, atlasMaps.map(map => map.id)) && sameIds(atlasIndex?.npcs, atlasNpcs.map(npc => npc.id)),
    `${atlasIndex?.maps?.length ?? 0} 張圖、${atlasIndex?.npcs?.length ?? 0} 個 NPC`);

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

/** 只留一般的門：NPC 傳送、已經標不確定的不用再對 */
function plainDoors(graph) {
  return Object.fromEntries(Object.entries(graph ?? {}).map(([from, list]) => [from, list.filter(([, name]) => !name.startsWith("npc:") && !name.startsWith(UNSURE))]));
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

/** 從所有有中文名的城鎮出發、走傳送門（含 NPC 傳送，不看等級）到得了的圖 */
function reachableFromTowns(graph, maps) {
  const seen = new Set();
  const queue = [];
  for (const [id, record] of Object.entries(maps ?? {})) {
    if (record.t && record.zh) {
      seen.add(Number(id));
      queue.push(Number(id));
    }
  }
  for (let head = 0; head < queue.length; head += 1) {
    for (const [target] of graph?.[String(queue[head])] || []) {
      if (seen.has(target)) continue;
      seen.add(target);
      queue.push(target);
    }
  }
  return seen;
}

main();
