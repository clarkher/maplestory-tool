/**
 * 偵測官方《V002 覺醒的力量》開機公告；看到了就把 pipeline/release.json 切到 V002。
 *
 * 用法（.github/workflows/release-on-open.yml 每 30 分鐘呼叫一次）：
 *   node pipeline/release-watch.mjs                    偵測，看到開機公告就切換
 *   node pipeline/release-watch.mjs --dry-run          只偵測、不寫檔
 *   node pipeline/release-watch.mjs --bulletin 83836   演練：指定一則公告來判斷（不看標題與日期）
 *   node pipeline/release-watch.mjs --simulate         演練：假裝看到開機公告，走完切換（搭配 --dry-run 就不寫檔）
 *
 * 判斷規則（2026-10-05 用官方公告 API 的真實標題訂）：
 *  - 只看 10/15 以後發佈、標題同時有「開機公告」與「V002」或「1015」的那則。
 *    前一晚的關機公告、10/02 的「V002 強勢登場」預告都可能寫到 V002，但那時伺服器還沒開。
 *  - 內文的「角色等級上限：N級」≥ 120，或「開放轉職階段：三轉」，才算真的上線。
 *    讀不到這兩行（公告格式改了）就不切換，寧可晚一點也不要提早放出還進不去的地圖。
 *
 * 結果寫進 GITHUB_OUTPUT：open、already、bulletin_id、title、url、level_cap、advancement、regions、mismatch。
 */
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { readActiveRelease, writeActiveRelease } from "./release.mjs";

const API = "https://maplestoryclassic.beanfun.com/api/Bulletin";
const BULLETIN_URL = "https://maplestoryclassic.beanfun.com/bulletin?Bid=";
const OPEN_SINCE = Date.parse("2026-10-15T00:00:00+08:00");
const V002_OPEN_TITLE = /^(?=.*開機公告)(?=.*(?:V002|1015))/;
// 「延後開機公告」之類的內文也可能先寫新版開放範圍，但那時伺服器還沒開
const NOT_OPEN_YET = /延後|延長|延期/;
const CN_DIGIT = { 一: 1, 二: 2, 三: 3, 四: 4, 1: 1, 2: 2, 3: 3, 4: 4 };

/** 公告時間（例：2026/10/15 14:03:00）一律是台灣時間 */
export function parseBulletinTime(text) {
  const match = String(text ?? "").match(/^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!match) return Number.NaN;
  const [, y, mo, d, h, mi, s] = match;
  return Date.parse(`${y}-${mo}-${d}T${h}:${mi}:${s}+08:00`);
}

/** 從公告列表挑出 V002 的開機公告，新的在前。還沒到發佈時間的（預約發佈）不算。 */
export function findOpenBulletins(table, { since = OPEN_SINCE, titleMatch = V002_OPEN_TITLE, now = Date.now() } = {}) {
  return (table ?? [])
    .filter(row => {
      const title = row.title ?? "";
      const at = parseBulletinTime(row._StartDateALL);
      return titleMatch.test(title) && !NOT_OPEN_YET.test(title) && at >= since && at <= now;
    })
    .sort((a, b) => parseBulletinTime(b._StartDateALL) - parseBulletinTime(a._StartDateALL));
}

/** 關鍵字後面到句號為止的那一段（最多 40 字），可能出現好幾次 */
function clauses(text, keyword) {
  return [...text.matchAll(new RegExp(`${keyword}([^。]{0,40})`, "g"))].map(match => match[1]);
}

/**
 * 讀開機公告內文的「開放地區／角色等級上限／開放轉職階段」。
 * 10/1 的寫法是「角色等級上限：100級。開放轉職階段：二轉。」；
 * 改版公告也可能寫成「100級 → 120級」「由100級提升至120級」「Lv.100 ➔ Lv.120」，所以取同一段裡最大的數字。
 */
export function parseOpenNotice(html) {
  const text = String(html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
  const caps = clauses(text, "等級上限").flatMap(clause =>
    [...clause.matchAll(/(?:(\d{2,3})\s*級|Lv\.?\s*(\d{2,3}))/gi)].map(match => Number(match[1] ?? match[2])));
  const stages = clauses(text, "轉職階段").flatMap(clause =>
    [...clause.matchAll(/([一二三四1-4])\s*轉/g)].map(match => CN_DIGIT[match[1]]));
  if (/第三次轉職|開放三轉/.test(text)) stages.push(3);
  const regions = text.match(/開放地區\s*[：:]\s*([^。]+?)\s*。/);
  return {
    levelCap: caps.length ? Math.max(...caps) : null,
    advancement: stages.length ? Math.max(...stages) : null,
    regionsText: regions ? regions[1].trim() : "",
  };
}

export function decide(notice) {
  if ((notice.levelCap ?? 0) >= 120) return { open: true, reason: `等級上限 ${notice.levelCap}` };
  if ((notice.advancement ?? 0) >= 3) return { open: true, reason: `開放到 ${notice.advancement} 轉` };
  return { open: false, reason: notice.levelCap || notice.advancement ? "還是 V001 的開放範圍" : "讀不到開放範圍" };
}

/** V002 會放行的上游地區，公告裡沒提到的列出來給人確認（公告沒寫地區就無從比對） */
export function regionMismatch(regionsText) {
  if (!regionsText) return [];
  const expect = { 冰原雪域: /冰原雪域|天空之城/, 廢礦: /廢礦/ };
  return Object.entries(expect).filter(([, pattern]) => !pattern.test(regionsText)).map(([region]) => region);
}

/* ------------------------------------------------------------------ 執行 */

async function post(url, body, tries = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt >= tries) throw new Error(`官方公告 API 連不上（${url}）：${error.message}`);
      await new Promise(resolve => setTimeout(resolve, attempt * 5_000));
    }
  }
}

/** 一頁一頁往回翻，翻到比 10/15 還早的公告就停（改版當天一次發好幾則，開機公告可能不在第一頁） */
async function listBulletins(maxPages = 10) {
  const rows = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const json = await post(`${API}/FindBulletin`, { pageSize: 10, kind: 0, page, method: 6 });
    const table = json?.data?.myDataSet?.table ?? [];
    rows.push(...table);
    if (!table.length || table.some(row => parseBulletinTime(row._StartDateALL) < OPEN_SINCE)) break;
  }
  return rows;
}

async function bulletinContent(id) {
  const json = await post(`${API}/BulletinDetail?pbid=${id}`, {});
  const table = json?.data?.myDataSet?.table;
  return { title: table?.title ?? "", content: table?.content ?? "" };
}

function output(values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${String(value ?? "").replace(/\n/g, " ")}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const simulate = args.includes("--simulate");
  const pinned = args.includes("--bulletin") ? args[args.indexOf("--bulletin") + 1] : "";

  if (readActiveRelease().version === "V002") {
    console.log("pipeline/release.json 已經是 V002，不用再切換");
    output({ open: false, already: true });
    return;
  }

  let hit = null;
  let unparsed = "";
  if (simulate) {
    hit = {
      bulletinId: "simulated",
      title: "（演練）假設的 10/15 開機公告",
      notice: { levelCap: 120, advancement: 3, regionsText: "楓之島、維多利亞島、天空之城、冰原雪域、廢礦區" },
    };
  } else {
    const candidates = pinned ? [{ bullentinId: pinned }] : findOpenBulletins(await listBulletins());
    if (!candidates.length) console.log("還沒看到 V002 的開機公告");
    for (const candidate of candidates) {
      const { title, content } = await bulletinContent(candidate.bullentinId);
      const notice = parseOpenNotice(content);
      const verdict = decide(notice);
      console.log(`公告 ${candidate.bullentinId}「${title}」：${verdict.reason}`);
      if (verdict.open) {
        hit = { bulletinId: candidate.bullentinId, title, notice };
        break;
      }
      // 標題對、內文讀不出 Lv.120 或三轉：可能是官方換了寫法，交給人看，不要自己猜
      if (!pinned && !unparsed) unparsed = `${candidate.bullentinId}｜${title}｜讀到等級上限 ${notice.levelCap ?? "無"}、轉職 ${notice.advancement ?? "無"}`;
    }
  }

  if (!hit) {
    output({ open: false, already: false, unparsed });
    return;
  }

  const url = hit.bulletinId === "simulated" ? "" : `${BULLETIN_URL}${hit.bulletinId}`;
  const mismatch = regionMismatch(hit.notice.regionsText);
  if (!dryRun) {
    writeActiveRelease("V002", {
      bulletinId: hit.bulletinId,
      title: hit.title,
      url,
      levelCap: hit.notice.levelCap,
      advancement: hit.notice.advancement,
      regions: hit.notice.regionsText,
      detectedAt: new Date().toISOString(),
    });
    console.log("pipeline/release.json 已切換到 V002");
  }
  output({
    open: true,
    already: false,
    bulletin_id: hit.bulletinId,
    title: hit.title,
    url,
    level_cap: hit.notice.levelCap,
    advancement: hit.notice.advancement,
    regions: hit.notice.regionsText,
    mismatch: mismatch.join("、"),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}
