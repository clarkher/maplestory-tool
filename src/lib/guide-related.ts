/**
 * 攻略文互導索引＋延伸閱讀（v2.19，使用者 11/12 照推薦：頁首等級條＋文末卡片、自動配＋related 可蓋、至少 3 條）。
 * 規格：docs/superpowers/specs/2026-11-12-guide-related-design.md
 * - 等級條：職業攻略文照職業線自動接（jobSeries）
 * - 文末相關：照 RELATED_RULES 的等級範圍＋排序挑（pickRelated）；.md 的 related:、職業文 JSON 的 related 排前面
 * 新的 .md 文章、GUIDE_PAGES 新頁一定要在 RELATED_RULES 登記，不然 guide-related.test.ts 紅。
 */
import type { ArticleEntry } from "./article-entry";
import { cardExcerpt, type GuideCard } from "./guide-catalog";
import { HALLOWEEN } from "./halloween";
import { LEVEL_CAP } from "./jobs";

/** 文末相關卡固定幾張（測試也照這個擋） */
export const RELATED_MIN = 3;

/** from～to：這篇給幾等的人看；rank 小的排前面；until：活動結束（ISO 時間），過了就不再推 */
export type RelatedRule = { from: number; to: number; rank: number; until?: string };

export const RELATED_RULES: Record<string, RelatedRule> = {
  // 活動：期間內排最前面
  "/guides/maple-leaf-shop": { from: 10, to: LEVEL_CAP, rank: 0, until: "2026-12-17T00:00:00+08:00" },
  // v2.18（#329）的新文章；還沒合進來時這行不作用（pickRelated 只挑攻略專區找得到的頁）
  "/guides/maple-leaf-weapon-jobs": { from: 30, to: 70, rank: 0, until: "2026-12-17T00:00:00+08:00" },
  "/event/halloween": { from: 10, to: LEVEL_CAP, rank: 0, until: HALLOWEEN.ends },
  // v2.38 11/19 更新整理：活動（皇家美容院、閃亮彗星）到 12/3，之後照一般文排
  "/guides/update-1119": { from: 10, to: LEVEL_CAP, rank: 0, until: "2026-12-03T14:00:00+08:00" },
  // v2.77 11/26 更新整理：補償最晚 12/31、轉蛋券到 12/17 維護前
  "/guides/update-1126": { from: 10, to: LEVEL_CAP, rank: 0, until: "2026-12-17T08:00:00+08:00" },
  // v2.96 12/3 更新整理：皇家美容院到 12/16、閃亮彗星到 12/17 維護前
  "/guides/update-1203": { from: 10, to: LEVEL_CAP, rank: 0, until: "2026-12-17T08:00:00+08:00" },
  // v3.00 薪火改版預告：12/17 上線後由開機整理接手，留到 1/28
  "/guides/xinhuo-1217": { from: 10, to: LEVEL_CAP, rank: 0, until: "2027-01-29T00:00:00+08:00" },
  // v3.05 幸福村聖誕活動：12/17 維護後～12/30 23:59，要 10 等以上完成一轉
  "/guides/christmas-1217": { from: 10, to: LEVEL_CAP, rank: 0, until: "2026-12-31T00:00:00+08:00" },
  // 羊年活動牧羊場的迎新年：1/1～1/7 23:59，10 等以上
  "/guides/sheep-2027": { from: 10, to: LEVEL_CAP, rank: 0, until: "2027-01-08T00:00:00+08:00" },
  // 1/7 改版：侵蝕地帶調查到 1/27、無盡之旅通行證到 2/17
  "/guides/erosion-zone": { from: 25, to: 150, rank: 0, until: "2027-01-28T00:00:00+08:00" },
  "/guides/endless-journey-pass": { from: 10, to: 150, rank: 0, until: "2027-02-18T00:00:00+08:00" },
  // v3.13 特級經驗值桑那（試營運到 2027/2/17 23:59，30 等以上二轉）＋查理中士換經驗比較
  "/guides/exp-sauna-1217": { from: 30, to: LEVEL_CAP, rank: 0, until: "2027-02-18T00:00:00+08:00" },
  // v2.46 11/21 發佈會：時間表、各新內容（排程到 1/28，開放後補內容；活動到期就照一般文排）
  "/guides/classic-roadmap-1121": { from: 10, to: LEVEL_CAP, rank: 0, until: "2027-01-29T00:00:00+08:00" },
  "/guides/teri-gift-2026": { from: 10, to: LEVEL_CAP, rank: 0, until: "2027-02-18T00:00:00+08:00" },
  "/guides/mobile-beta": { from: 1, to: LEVEL_CAP, rank: 1 },
  "/guides/zakum-1217": { from: 50, to: LEVEL_CAP, rank: 1 },
  "/guides/dim-tunnel-pq": { from: 80, to: 105, rank: 1 },
  // 轉職、新手：照等級最該看的
  "/guide": { from: 1, to: 30, rank: 1 },
  "/guides/third-job": { from: 31, to: 90, rank: 1 },
  "/guide#pq-moon": { from: 10, to: 21, rank: 2 },
  "/guide#pq-kerning": { from: 21, to: 30, rank: 2 },
  "/guides/adventurer-ring": { from: 30, to: LEVEL_CAP, rank: 2 },
  // 誰都用得到
  "/guides/medals": { from: 8, to: LEVEL_CAP, rank: 3 },
  "/guides/love-symbols": { from: 50, to: LEVEL_CAP, rank: 4 },
  // v2.28 系列任務、地區懶人包、職業配點：照接得到的等級
  "/guides/quest-line-3053": { from: 30, to: 45, rank: 3 },
  "/guides/quest-line-2010": { from: 25, to: 50, rank: 3 },
  "/guides/quests-victoria": { from: 8, to: 70, rank: 2 },
  "/guides/skill-build-spearman": { from: 10, to: LEVEL_CAP, rank: 4 },
  // v2.30 第二輪系列任務（接取等級最低～最高再往後 15 等；楓之島沒寫等級的算 1～10）＋另兩區懶人包
  "/guides/quest-line-1037": { from: 1, to: 10, rank: 3 },
  "/guides/quest-line-1009": { from: 1, to: 10, rank: 3 },
  "/guides/quest-line-2089": { from: 10, to: 57, rank: 3 },
  "/guides/quest-line-2162": { from: 10, to: 85, rank: 3 },
  "/guides/quest-line-2082": { from: 10, to: 67, rank: 3 },
  "/guides/quest-line-2171": { from: 10, to: 25, rank: 3 },
  "/guides/quest-line-2029": { from: 15, to: 40, rank: 3 },
  "/guides/quest-line-2002": { from: 15, to: 70, rank: 3 },
  "/guides/quest-line-2065": { from: 20, to: 38, rank: 3 },
  "/guides/quest-line-2014": { from: 20, to: 35, rank: 3 },
  "/guides/quest-line-2019": { from: 30, to: 70, rank: 3 },
  "/guides/quest-line-2144": { from: 35, to: 50, rank: 3 },
  "/guides/quest-line-2222": { from: 50, to: 65, rank: 3 },
  "/guides/quest-line-2157": { from: 55, to: 70, rank: 3 },
  "/guides/quest-line-2213": { from: 65, to: 80, rank: 3 },
  "/guides/quest-line-2000": { from: 10, to: 45, rank: 3 },
  "/guides/quest-line-3044": { from: 40, to: 55, rank: 3 },
  "/guides/quest-line-3086": { from: 30, to: 45, rank: 3 },
  "/guides/quest-line-3000": { from: 40, to: 55, rank: 3 },
  "/guides/quest-line-3004": { from: 55, to: 75, rank: 3 },
  "/guides/quest-line-3105": { from: 90, to: 105, rank: 3 },
  "/guides/quests-maple-island": { from: 1, to: 10, rank: 2 },
  "/guides/quests-el-nath": { from: 30, to: 100, rank: 2 },
  // v2.30 第三輪配點
  "/guides/skill-build-berserker": { from: 10, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-page": { from: 10, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-fire-poison-wizard": { from: 8, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-ice-lightning-wizard": { from: 8, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-priest": { from: 8, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-hunter": { from: 10, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-crossbowman": { from: 10, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-assassin": { from: 10, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-bandit": { from: 10, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-brawler": { from: 10, to: LEVEL_CAP, rank: 4 },
  "/guides/skill-build-gunslinger": { from: 10, to: LEVEL_CAP, rank: 4 },
  "/updates": { from: 1, to: LEVEL_CAP, rank: 5 },
};

/* ------------------------------------------------------------------ 等級條 */

export type SeriesEntry = ArticleEntry & { jobName: string };
export type SeriesItem = SeriesEntry & { here: boolean };
export type JobSeries = { title: string; items: SeriesItem[]; next?: SeriesEntry };

const rootOf = (job: number) => job - (job % 100);
const branchOf = (job: number) => job - (job % 10);

/**
 * 二轉、三轉文：一轉那篇＋同一條二轉線（含三轉）照等級排，下一段＝下一格。
 * 一轉文（10～30）：自己＋每條二轉線的第一篇；下一步是分岔，沒有下一段大卡。
 */
export function jobSeries(entries: readonly SeriesEntry[], job: number, from: number): JobSeries {
  const root = rootOf(job);
  const byFrom = (a: SeriesEntry, b: SeriesEntry) => a.from - b.from || a.job - b.job;
  const rootEntries = entries.filter(entry => entry.job === root).sort(byFrom);
  const rootName = rootEntries[0]?.jobName ?? "";
  const mark = (list: SeriesEntry[]) => list.map(entry => ({ ...entry, here: entry.job === job && entry.from === from }));
  if (job === root) {
    const branches = [...new Set(entries.filter(entry => entry.job !== root && rootOf(entry.job) === root).map(entry => branchOf(entry.job)))].sort((a, b) => a - b);
    const firsts = branches.map(branch => entries.filter(entry => branchOf(entry.job) === branch).sort(byFrom)[0]);
    return { title: `${rootName}之後走哪條`, items: mark([...rootEntries, ...firsts]) };
  }
  const branch = branchOf(job);
  const line = [...rootEntries, ...entries.filter(entry => entry.job !== root && branchOf(entry.job) === branch).sort(byFrom)];
  const branchName = entries.find(entry => entry.job === branch)?.jobName ?? entries.find(entry => entry.job === job)?.jobName ?? "";
  const items = mark(line);
  const at = items.findIndex(item => item.here);
  return { title: `${branchName}這條線`, items, next: at >= 0 ? line[at + 1] : undefined };
}

/* ------------------------------------------------------------------ 文末相關 */

/**
 * 跟本篇等級範圍重疊、沒過期的，照 rank 排（同 rank 照規則表順序）；override（手動 related）排最前面。
 * 不放自己、不放 exclude（下一段大卡那篇）。override 寫了找不到的頁直接丟錯（建置失敗，不要默默少一張）。
 */
export function pickRelated({ href, from, to, cards, rules = RELATED_RULES, now, override = [], exclude = [] }: {
  href: string; from: number; to: number; cards: readonly GuideCard[]; rules?: Record<string, RelatedRule>; now: number; override?: readonly string[]; exclude?: readonly string[];
}): GuideCard[] {
  const byHref = new Map(cards.map(card => [card.href, card]));
  const skip = new Set([href, ...exclude]);
  const picked: GuideCard[] = [];
  for (const link of override) {
    const card = byHref.get(link);
    if (!card) throw new Error(`${href} 的 related 寫了 ${link}，攻略專區找不到這頁`);
    if (!skip.has(link)) { picked.push(card); skip.add(link); }
  }
  const order = Object.keys(rules);
  const auto = Object.entries(rules)
    .filter(([link, rule]) => !skip.has(link) && byHref.has(link) && rule.from <= to && from <= rule.to && (!rule.until || now < new Date(rule.until).getTime()))
    .sort(([a, x], [b, y]) => x.rank - y.rank || order.indexOf(a) - order.indexOf(b))
    .map(([link]) => byHref.get(link)!);
  return [...picked, ...auto].slice(0, Math.max(RELATED_MIN, picked.length)).map(card => ({ ...card, title: cardExcerpt(card.title) }));
}
