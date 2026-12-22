/** 審查抓到的：借來的數值不混進自己的成績、換職業記得住、壞連結擋掉、出手時間不進位、怪追到平台邊站好 */
import { expect, it } from "vitest";
import { arenaConfig, startState } from "../config";
import { defaultKeys } from "../keys";
import type { Run } from "../score";
import { parseShare, shareHash } from "../share";
import { readArena, rememberRun, saveArena, saveChoice } from "../store";
import { START, TERRAIN } from "../terrain";
import { createWorld, NO_INPUT, step, type ArenaConfig } from "../world";
import { DATA } from "./data";

const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value) };
};
const RUN: Run = { job: 400, level: 25, monsterId: 2230101, weaponId: 1, power: 20, damage: 100, kills: 5, exp: 10, best: 30, landed: 9 };

it("借來的數值打的，不寫進自己的上一場、最好一場", () => {
  const store = memory();
  rememberRun(store, RUN);
  rememberRun(store, { ...RUN, kills: 99 }, false);
  const next = rememberRun(store, { ...RUN, kills: 6 });
  expect(next.last!.kills).toBe(5);
  expect(next.best.kills).toBe(6);
});

it("只換職業、只切簡易複雜：記得住，存好的數值不動", () => {
  const store = memory();
  const mine = startState(DATA, 400, 25, null, null);
  saveArena(store, mine, "simple");
  const before = readArena(store).jobs;
  saveChoice(store, { job: 200 });
  saveChoice(store, { mode: "full" });
  expect(readArena(store)).toEqual({ job: 200, mode: "full", jobs: before, extras: {} });
});

it("沒有這個職業的分享連結當沒有", () => {
  const state = startState(DATA, 400, 25, null, null);
  const hash = shareHash(state, RUN);
  expect(parseShare(hash)).not.toBeNull();
  for (const job of [401, 499, 150]) expect(parseShare(hash.replace("j=400", `j=${job}`)), String(job)).toBeNull();
});

it("Mac 的攻擊鍵先寫 Z（Ctrl＋方向鍵會切桌面）", () => {
  expect(defaultKeys(true).attack[0]).toBe("KeyZ");
  expect(defaultKeys(false).attack[0]).toBe("ControlLeft");
});

const world = (patch: Partial<ArenaConfig>) => {
  const cfg = arenaConfig(DATA, startState(DATA, 400, 25, null, null)) as ArenaConfig;
  return createWorld({ ...cfg, ...patch }, TERRAIN, 1, START);
};
it.each([540, 600, 720, 810])("一直按攻擊：%i 毫秒一招，60 秒的次數跟算的一樣", ms => {
  const it60 = world({ ms });
  it60.mobs = [];
  while (!it60.over) step(it60, { ...NO_INPUT, attack: true });
  expect(Math.abs(it60.stats.casts - 60_000 / ms)).toBeLessThanOrEqual(1);
});

it("怪追到平台邊：站在邊上面向角色，不背對原地走", () => {
  const scene = world({});
  const [mob] = scene.mobs;
  const line = TERRAIN.lines[mob.line];
  scene.mobs = [mob];
  Object.assign(mob, { x: line[1] - 16, chase: 3, stun: 0 });
  Object.assign(scene.player, { x: line[1] + 200, safe: 99 });
  for (let i = 0; i < 60; i++) step(scene, NO_INPUT);
  expect(mob.dir).toBe(scene.player.x > mob.x ? 1 : -1);
});
