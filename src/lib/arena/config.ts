/** 練功場的設定 → 遊戲數值：傷害、出手時間、下數全部走傷害計算機的 computeGroup，不另寫公式。 */
import { hitChance } from "../damage";
import { attackSkillIds, BASIC_ATTACK, HEAL, HEAL_TARGETS_MAX, MOB_COUNT, SKILL_RULES } from "../damage-skills";
import { computeGroup, defaultState, relevel, type CalcData, type CalcState, type GroupResult } from "../damage-view";
import { skillBaseMs } from "../damage-speed";
import { isMagicJob } from "../gear";
import { baseJob, clampJobLevel } from "./jobs";
import type { Monster } from "../types";
import sprites from "./sprites.gen.json";
import type { ArenaConfig, Attack, HitSpec } from "./world";

/** 練功場有的怪（圖在 public/arena，scripts/arena-assets.mjs）；數值一律讀 monsters.json */
export const ARENA_MOBS = [210100, 1110100, 1210103, 2110200, 2230101, 3230100, 3210800, 4230103, 4230126, 5130103, 5130101, 6130100, 7130100, 8140000];
/** 殭屍菇菇、木乃伊犬是給群體治癒打的（只打得到不死系） */
const REACH: Record<string, number> = { 弓: 400, 弩: 400, 拳套: 350, 槍: 130, 矛: 130 };
const MELEE = 90;
const MAGIC = 300;
const AROUND = 130;

export function arenaMobs(monsters: Monster[], skillId: number): Monster[] {
  return ARENA_MOBS.flatMap(id => monsters.filter(monster => monster.id === id && (skillId !== HEAL || monster.und)))
    .sort((a, b) => (a.lv ?? 0) - (b.lv ?? 0) || a.id - b.id);
}

/** 沒選過就挑「平均 3 次內打得死」裡等級最高的（不比自己高）；沒有這種的就挑最好打那隻 */
export function pickMob(data: CalcData, state: CalcState): number {
  const [group] = state.groups;
  const list = arenaMobs(data.monsters, state.shared.skillId).map(monster => {
    const result = computeGroup(data, state.shared, group, monster);
    return { monster, uses: result.ok && result.vs ? result.vs.kills.avg : Infinity };
  });
  const easy = list.filter(entry => entry.uses <= 3 && (entry.monster.lv ?? 0) <= group.level);
  return (easy.at(-1) ?? [...list].sort((a, b) => a.uses - b.uses)[0]).monster.id;
}

const weaponOf = (data: CalcData, state: CalcState) => data.gear.weapons.find(weapon => weapon.id === state.groups[0].weaponId);

/** 這個職業、這把武器用得出來，而且查得到出手時間的攻擊技能 */
export function arenaSkills(data: CalcData, state: CalcState): number[] {
  const type = weaponOf(data, state)?.s ?? "";
  return attackSkillIds(data.skills, state.shared.job).filter(id => {
    const only = id === BASIC_ATTACK ? undefined : SKILL_RULES[id]?.weapons;
    return (!only || only.includes(type)) && skillBaseMs(id, type, state.shared.skillLevel) !== null;
  });
}

export const monsterOf = (data: CalcData, state: CalcState) => data.monsters.find(monster => monster.id === state.shared.monsterId) ?? null;
export const resultOf = (data: CalcData, state: CalcState): GroupResult => computeGroup(data, state.shared, state.groups[0], monsterOf(data, state));

/** 技能用不出來（換了武器、存檔是舊的）就換成打最痛的那招；怪不在練功場就換成等級合的 */
export function fixState(data: CalcData, state: CalcState): CalcState {
  let next = state;
  const skills = arenaSkills(data, next);
  if (!skills.includes(next.shared.skillId) && skills.length) {
    const levels = next.groups[0].levels;
    const level = (id: number) => (id === BASIC_ATTACK ? 1 : levels[id] || (data.skills.get(id)?.levels?.length ?? 1));
    const value = (id: number) => {
      const result = computeGroup(data, { ...next.shared, skillId: id, skillLevel: level(id), monsterId: null }, next.groups[0], null);
      return result.ok && id !== HEAL ? result.expectedUse : 0;
    };
    // 有學的先；都沒學（等級太低）才看全部
    const learned = skills.filter(id => id === BASIC_ATTACK || (levels[id] ?? 0) > 0);
    const best = [...(learned.length ? learned : skills)].sort((a, b) => value(b) - value(a))[0];
    next = { ...next, shared: { ...next.shared, skillId: best, skillLevel: level(best) } };
  }
  if (!arenaMobs(data.monsters, next.shared.skillId).some(monster => monster.id === next.shared.monsterId)) {
    next = { ...next, shared: { ...next.shared, monsterId: pickMob(data, next) } };
  }
  return next;
}

/** 這個職業的起點：練功場存過的 → 計算機存過的（只拿來抄，不寫回去）→ 預設 */
export function startState(data: CalcData, job: number, level: number, saved: CalcState | null, calculator: CalcState | null): CalcState {
  const lv = clampJobLevel(job, level);
  const usable = (state: CalcState | null) => (state && state.shared.job === job && weaponOf(data, state) ? state : null);
  const base = usable(saved) ?? usable(calculator);
  if (base) return fixState(data, base);
  const fresh = defaultState(data, job, lv, null);
  return fixState(data, { ...fresh, shared: { ...fresh.shared, monsterId: null } });
}

/** 換等級：沒改過的跟著新等級換建議值（跟計算機同一條）；怪是自己挑的就留著，還是自動挑的那隻才跟著換 */
export function changeLevel(data: CalcData, state: CalcState, level: number): CalcState {
  const { monsterId } = state.shared;
  const auto = monsterId === pickMob(data, state);
  const next = relevel(data, state, level);
  return fixState(data, { ...next, shared: { ...next.shared, monsterId: auto ? null : monsterId } });
}

/** 練功場自己的設定（計算機沒有這兩格）：能力視窗的命中（0＝沒填，當每下都中）、第二招（null＝不用；0 是普通攻擊） */
export type Extra = { accuracy: number; alt: number | null };
export const NO_EXTRA: Extra = { accuracy: 0, alt: null };

/** 這一場填的數值，寫成看得懂的字（成績卡並排時只列不一樣的）；武器、攻擊、第一招另外寫 */
export function setupOf(state: CalcState, extra: Extra, skillName: (id: number) => string, ammo: string | null): Record<string, string> {
  const [group] = state.groups;
  const { STR, DEX, INT, LUK } = group.stats;
  const magic = isMagicJob(state.shared.job);
  return {
    能力值: `${STR}/${DEX}/${INT}/${LUK}`,
    技能等級: `Lv.${state.shared.skillLevel}`,
    其他攻擊: String(group.extra),
    ...(magic ? {} : { 命中: extra.accuracy ? String(extra.accuracy) : "沒填" }),
    第二招: extra.alt === null ? "不用" : skillName(extra.alt),
    增益: [...group.buffs, ...(group.charge === null ? [] : [group.charge])].map(skillName).join("、") || "沒開",
    加速: group.booster ? "有" : "沒有",
    ...(ammo ? { 飛鏢箭矢: ammo } : {}),
  };
}

/** 第二招能選的：跟第一招不同、打得到現在這隻怪的 */
export function altSkills(data: CalcData, state: CalcState): number[] {
  return arenaSkills(data, state).filter(id => id !== state.shared.skillId && !("reason" in attackFor(data, withSkill(data, state, id), 0)));
}
/** 換成這招（等級照有點的，沒點過就滿級） */
export function withSkill(data: CalcData, state: CalcState, skillId: number): CalcState {
  const skillLevel = skillId === BASIC_ATTACK ? 1 : state.groups[0].levels[skillId] || (data.skills.get(skillId)?.levels?.length ?? 1);
  return { ...state, shared: { ...state.shared, skillId, skillLevel } };
}

export function arenaConfig(data: CalcData, state: CalcState, extra: Extra = NO_EXTRA): ArenaConfig | { reason: string } {
  const main = attackFor(data, state, extra.accuracy);
  if ("reason" in main) return main;
  const monster = monsterOf(data, state)!;
  const second = extra.alt !== null && altSkills(data, state).includes(extra.alt) ? attackFor(data, withSkill(data, state, extra.alt), extra.accuracy) : null;
  return {
    ...main,
    alt: second && !("reason" in second) ? second : null,
    mob: { hp: monster.hp, exp: monster.exp, speed: Math.max(18, 70 * (1 + (monster.spd ?? 0) / 100)), half: Math.min(60, (sprites.mobs as Record<string, { w: number }>)[monster.id].w * 0.28) },
  };
}

/** 一招的數值 */
function attackFor(data: CalcData, state: CalcState, accuracy: number): Attack | { reason: string } {
  const monster = monsterOf(data, state);
  if (!monster) return { reason: "先選一隻怪" };
  const result = resultOf(data, state);
  if (!result.ok) return { reason: result.reason };
  if (!result.vs || !result.speed) return { reason: "這招的出手時間查不到，換一招" };
  const type = weaponOf(data, state)?.s ?? "";
  const { skillId } = state.shared;
  const maxTargets = MOB_COUNT[skillId] ?? 1;
  const magic = isMagicJob(state.shared.job);
  const around = maxTargets >= 3 && (skillId === HEAL || /周圍|四周/.test(data.skills.get(skillId)?.desc ?? ""));
  const spec = (from: GroupResult): HitSpec => {
    if (!from.ok || !from.vs) throw new Error("算不出傷害");
    return { hit: from.vs.hit, crit: from.vs.crit?.hit ?? null };
  };
  return {
    ...spec(result),
    critRate: result.critRate ?? 0,
    hits: result.hits,
    ms: result.speed.ms,
    maxTargets,
    reach: around ? AROUND : magic ? MAGIC : REACH[type] ?? MELEE,
    around,
    ranged: !around && (magic || type === "弓" || type === "弩" || type === "拳套"),
    byCount: skillId === HEAL
      ? Array.from({ length: HEAL_TARGETS_MAX }, (_, i) => spec(computeGroup(data, { ...state.shared, targets: i + 1 }, state.groups[0], monster)))
      : null,
    splash: result.splash?.hit ?? null,
    hitRate: magic || accuracy <= 0 ? 1 : hitChance(accuracy, state.groups[0].level, monster),
  };
}

/** 預設造型的圖：哪一系＋哪種武器；沒有那種武器的圖就用這一系第一種 */
export function heroKey(job: number, weaponType: string, keys: string[]): string {
  const look = { 100: "warrior", 200: "mage", 300: "archer", 400: "thief" }[baseJob(job)] ?? "thief";
  return keys.find(key => key === `${look}-${weaponType}`) ?? keys.find(key => key.startsWith(`${look}-`))!;
}
