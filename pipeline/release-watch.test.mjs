import test from "node:test";
import assert from "node:assert/strict";
import { parseBulletinTime, findOpenBulletins, parseOpenNotice, decide, regionMismatch } from "./release-watch.mjs";

// 公告列表 API（FindBulletin）回傳的真實欄位與標題（2026-10-05 實抓），外加兩則照慣例推測的 10/14、10/15 公告
const row = (id, at, title, cat = "758") => ({ bullentinId: id, _StartDateALL: at, bullentinCatId: cat, title });
const LIST = [
  row("84002", "2026/10/15 14:03:00", "新楓之谷：經典版 《1015(四)V002覺醒的力量 例行維護開機公告》", "759"),
  row("84001", "2026/10/14 19:10:00", "新楓之谷：經典版《1014(三)覺醒的力量例行維護關機公告》"),
  row("83855", "2026/10/03 00:28:00", "新楓之谷：經典版《1002(五)遊戲異常行為制裁公告》"),
  row("83849", "2026/10/02 00:00:00", "新楓之谷：經典版－《V002覺醒的力量》10/15 強勢登場", "759"),
  row("83836", "2026/10/01 13:59:00", "新楓之谷：經典版 《1001(四)V001初心啟航 例行維護開機公告》", "759"),
  row("83831", "2026/09/30 19:16:00", "新楓之谷：經典版《0930(三)初心啟航例行維護關機公告》"),
];

// 10/1 開機公告內文的實際片段（BulletinDetail?pbid=83836）
const V001_NOTICE = `<p><span style="font-size:11pt">本次版本開放內容如下 :</span></p>
<p><span style="font-size:11pt">開放地區：楓之島、維多利亞島（含奇幻村、螞蟻礦坑）。</span></p>
<p><span style="font-size:11pt">角色等級上限：100級。</span></p>
<p><span style="font-size:11pt">開放轉職階段：二轉。</span></p>`;

// 測試裡的「現在」：10/15 開機之後，免得被「還沒到發佈時間」的規則濾掉
const AFTER_OPEN = Date.parse("2026-10-16T00:00:00+08:00");

const V002_NOTICE = `<p>開放地區：楓之島、維多利亞島、天空之城、冰原雪域、廢礦區。</p>
<p>角色等級上限：120級。</p><p>開放轉職階段：三轉。</p>`;

test("公告時間以台灣時間解讀", () => {
  assert.equal(parseBulletinTime("2026/10/15 08:00:00"), Date.parse("2026-10-15T00:00:00Z"));
  assert.ok(Number.isNaN(parseBulletinTime("")));
});

test("只挑 10/15 以後發佈、標題是 V002 開機公告的那則", () => {
  const found = findOpenBulletins(LIST, { now: AFTER_OPEN });
  assert.deepEqual(found.map(b => b.bullentinId), ["84002"]);
});

test("前一晚的關機公告、10/2 的預告、V001 的開機公告都不算", () => {
  const withoutOpen = LIST.filter(b => b.bullentinId !== "84002");
  assert.deepEqual(findOpenBulletins(withoutOpen, { now: AFTER_OPEN }), []);
});

test("可以指定起算時間（演練用過去的公告）", () => {
  const found = findOpenBulletins(LIST, { since: Date.parse("2026-09-30T16:00:00Z"), titleMatch: /開機公告/, now: AFTER_OPEN });
  assert.deepEqual(found.map(b => b.bullentinId), ["84002", "83836"]);
});

test("讀得出 10/1 開機公告的開放範圍，而且不會觸發切換", () => {
  const notice = parseOpenNotice(V001_NOTICE);
  assert.equal(notice.levelCap, 100);
  assert.equal(notice.advancement, 2);
  assert.equal(notice.regionsText, "楓之島、維多利亞島（含奇幻村、螞蟻礦坑）");
  assert.equal(decide(notice).open, false);
});

test("開機公告寫 Lv.120 或三轉就切換", () => {
  const notice = parseOpenNotice(V002_NOTICE);
  assert.equal(notice.levelCap, 120);
  assert.equal(notice.advancement, 3);
  assert.equal(decide(notice).open, true);
  assert.equal(decide({ levelCap: 120, advancement: null, regionsText: "" }).open, true);
  assert.equal(decide({ levelCap: null, advancement: 3, regionsText: "" }).open, true);
});

test("公告格式改了、什麼都讀不到時不切換", () => {
  const notice = parseOpenNotice("<p>親愛的冒險者：伺服器已開機。</p>");
  assert.equal(notice.levelCap, null);
  assert.equal(notice.advancement, null);
  assert.equal(decide(notice).open, false);
});

test("延後開機公告、還沒到發佈時間的公告都不算", () => {
  const list = [
    row("84010", "2026/10/15 12:00:00", "新楓之谷：經典版《1015(四)V002覺醒的力量 延後開機公告》", "759"),
    row("84011", "2026/10/15 18:00:00", "新楓之谷：經典版 《1015(四)V002覺醒的力量 例行維護開機公告》", "759"),
  ];
  const now = Date.parse("2026-10-15T14:00:00+08:00");
  assert.deepEqual(findOpenBulletins(list, { now }), []);
  assert.deepEqual(findOpenBulletins(list, { now: Date.parse("2026-10-15T18:30:00+08:00") }).map(b => b.bullentinId), ["84011"]);
});

test("內文寫成前後對照、或先寫別的等級上限，也讀得到新的上限", () => {
  assert.equal(parseOpenNotice("<p>角色等級上限：100級 → 120級。</p><p>開放轉職階段：二轉 → 三轉。</p>").levelCap, 120);
  assert.equal(parseOpenNotice("<p>角色等級上限：100級 → 120級。</p><p>開放轉職階段：二轉 → 三轉。</p>").advancement, 3);
  assert.equal(parseOpenNotice("<p>寵物等級上限：30級。</p><p>角色等級上限：120級。</p>").levelCap, 120);
  const raised = parseOpenNotice("<p>角色等級上限由100級提升至120級，並開放第三次轉職。</p>");
  assert.equal(raised.levelCap, 120);
  assert.equal(raised.advancement, 3);
  assert.equal(parseOpenNotice("<p>等級上限突破（Lv.100 ➔ Lv.120）</p>").levelCap, 120);
});

test("10/1 開機公告的寫法仍判斷為不切換", () => {
  assert.equal(decide(parseOpenNotice(V001_NOTICE)).open, false);
});

test("公告列出的地區跟設定對不上時要標出來", () => {
  assert.deepEqual(regionMismatch("楓之島、維多利亞島、天空之城、冰原雪域、廢礦區"), []);
  assert.deepEqual(regionMismatch("楓之島、維多利亞島、天空之城、冰原雪域"), ["廢礦"]);
  assert.deepEqual(regionMismatch(""), []);
});
