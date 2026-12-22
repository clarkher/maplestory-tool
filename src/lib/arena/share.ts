/** 分享連結：/plan/arena#…，數值跟成績都寫在 # 後面，不會送到伺服器。網址誰都能改，讀進來每一格都要夾回範圍 */
import { BUFFS } from "../damage-skills";
import type { CalcState } from "../damage-view";
import { jobOption } from "../jobs";
import { NO_EXTRA, type Extra } from "./config";
import { clampJobLevel, isArenaJob } from "./jobs";
import type { Run } from "./score";
import { ACCURACY_MAX } from "./store";

const STATS = ["STR", "DEX", "INT", "LUK"] as const;
export type Shared = { state: CalcState; run: Run; extra: Extra };

export function shareHash(state: CalcState, run: Run, extra: Extra = NO_EXTRA): string {
  const [group] = state.groups;
  const params = new URLSearchParams({
    j: String(state.shared.job), l: String(group.level), k: `${state.shared.skillId}.${state.shared.skillLevel}`, m: String(state.shared.monsterId ?? 0),
    w: String(group.weaponId ?? 0), s: STATS.map(stat => group.stats[stat]).join("."), x: String(group.extra), b: group.booster ? "1" : "0",
    r: [run.kills, run.damage, run.best, run.landed, run.exp].join("."),
  });
  if (group.weaponAtk !== null) params.set("a", String(group.weaponAtk));
  if (group.ammoId !== null) params.set("n", String(group.ammoId));
  if (group.tab) params.set("t", group.tab);
  if (group.buffs.length) params.set("u", group.buffs.join("."));
  if (group.charge !== null) params.set("c", String(group.charge));
  if (extra.accuracy) params.set("y", String(extra.accuracy));
  if (extra.alt !== null) params.set("z", String(extra.alt));
  const levels = Object.entries(group.levels).filter(([, level]) => level > 0).map(([id, level]) => `${id}-${level}`);
  if (levels.length) params.set("v", levels.join("."));
  return `#${params}`;
}

/** 不是整數、負的、大得離譜都當沒有 */
const whole = (text: string | null | undefined, max: number): number | null => (text && /^\d{1,10}$/.test(text) && Number(text) <= max ? Number(text) : null);
const list = (text: string | null) => (text ? text.split(".") : []);

export function parseShare(hash: string): Shared | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const get = (key: string) => params.get(key);
  const job = whole(get("j"), 999);
  const level = whole(get("l"), 200);
  const [skillId, skillLevel] = list(get("k")).map(text => whole(text, 99_999_999));
  const monsterId = whole(get("m"), 99_999_999);
  const weaponId = whole(get("w"), 99_999_999);
  const stats = list(get("s")).map(text => whole(text, 999));
  const score = list(get("r")).map(text => whole(text, 9_999_999_999));
  if (job === null || !isArenaJob(job) || !jobOption(job) || level === null || skillId == null || skillLevel == null || !monsterId || !weaponId) return null;
  if (stats.length !== 4 || stats.includes(null) || score.length !== 5 || score.includes(null)) return null;
  const lv = clampJobLevel(job, level);
  const [kills, damage, best, landed, exp] = score as number[];
  // 60 秒最多出手約 200 次、一次最多 15 隻：超過就是改過的網址
  if (kills > 3000 || landed > 1000) return null;
  const levels: Record<number, number> = {};
  for (const pair of list(get("v"))) {
    const [id, at] = pair.split("-").map(text => whole(text, 99_999_999));
    if (id && at && at <= 30) levels[id] = at;
  }
  const buffs = new Set(BUFFS.map(buff => buff.id));
  const group = {
    tab: get("t"), level: lv, weaponId, weaponAtk: whole(get("a"), 999), ammoId: whole(get("n"), 99_999_999), extra: whole(get("x"), 999) ?? 0,
    stats: Object.fromEntries(STATS.map((stat, i) => [stat, stats[i]])) as Record<(typeof STATS)[number], number>,
    buffs: list(get("u")).map(Number).filter(id => buffs.has(id)), charge: whole(get("c"), 99_999_999), levels, booster: get("b") !== "0",
  };
  return {
    state: { shared: { job, skillId, skillLevel: Math.max(1, Math.min(30, skillLevel)), monsterId }, groups: [group, { ...group }] },
    extra: { accuracy: whole(get("y"), ACCURACY_MAX) ?? 0, alt: whole(get("z"), 99_999_999) },
    run: { job, level: lv, monsterId, weaponId, power: group.weaponAtk, kills, damage, best, landed, exp, skillId },
  };
}
