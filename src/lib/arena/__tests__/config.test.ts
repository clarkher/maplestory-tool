import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { HEAL } from "../../damage-skills";
import { computeGroup, defaultState } from "../../damage-view";
import { arenaConfig, arenaMobs, arenaSkills, ARENA_MOBS, changeLevel, fixState, heroKey, monsterOf, startState } from "../config";
import { ARENA_JOB_GROUPS, arenaProfile, minLevelFor } from "../jobs";
import map from "../map.gen.json";
import sprites from "../sprites.gen.json";
import { compareText, tenMinutes, usesPerKill, type Run } from "../score";
import { parseShare, shareHash } from "../share";
import { readArena, rememberRun, saveArena } from "../store";
import { actionOf, DEFAULT_KEYS, isBlocked, parseKeys, rebind } from "../keys";
import { DATA, JOBS } from "./data";

const RUN: Run = { job: 400, level: 25, monsterId: 1210103, weaponId: 1, power: 24, damage: 5000, kills: 20, exp: 520, best: 300, landed: 31 };
const memory = (start: Record<string, string> = {}) => ({ data: start, getItem(key: string) { return this.data[key] ?? null; }, setItem(key: string, value: string) { this.data[key] = value; } });

describe("練功場的圖", () => {
  it("每隻怪、每種造型四個動作都有，檔案都在", () => {
    for (const id of ARENA_MOBS) {
      const sprite = (sprites.mobs as Record<string, { src: string; acts: object }>)[id];
      expect(Object.keys(sprite.acts), String(id)).toEqual(["stand", "move", "hit", "die"]);
      expect(fs.existsSync(`public${sprite.src.split("?")[0]}`)).toBe(true);
    }
    for (const sprite of Object.values(sprites.heroes)) {
      expect(Object.keys(sprite.acts)).toEqual(["stand", "walk", "jump", "attack", "climb"]);
      expect(fs.existsSync(`public${sprite.src.split("?")[0]}`)).toBe(true);
    }
  });
  it("刷怪點都站在地板上", () => {
    expect(map.spawns.length).toBeGreaterThan(20);
    for (const [x, y] of map.spawns) expect(map.lines.some(line => line[2] === y && x > line[0] && x < line[1]), `${x},${y}`).toBe(true);
  });
});

describe("練功場的設定", () => {
  it("24 個職業的預設（轉職等級、120 等）都打得起來，數字跟傷害計算機一樣", () => {
    expect(ARENA_JOB_GROUPS.flatMap(group => group.options.map(option => option.id)).sort()).toEqual([...JOBS].sort());
    for (const job of JOBS) {
      for (const level of [minLevelFor(job), 120]) {
        const state = startState(DATA, job, level, null, null);
        const cfg = arenaConfig(DATA, state);
        if ("reason" in cfg) throw new Error(`${job} Lv${level}：${cfg.reason}`);
        const result = computeGroup(DATA, state.shared, state.groups[0], DATA.monsters.find(monster => monster.id === state.shared.monsterId)!);
        if (!result.ok || !result.vs) throw new Error("算不出來");
        expect(cfg.hit).toEqual(result.vs.hit);
        expect(cfg).toMatchObject({ hits: result.hits, ms: result.speed!.ms, critRate: result.critRate ?? 0 });
        expect(arenaSkills(DATA, state)).toContain(state.shared.skillId);
        const weapon = DATA.gear.weapons.find(entry => entry.id === state.groups[0].weaponId)!;
        expect(heroKey(job, weapon.s, Object.keys(sprites.heroes)), `${job} ${weapon.s}`).toContain(weapon.s);
      }
    }
  });
  it("選得到的每一招都算得出傷害跟出手時間", () => {
    for (const job of JOBS) {
      const state = startState(DATA, job, 120, null, null);
      for (const skillId of arenaSkills(DATA, state)) {
        const next = { ...state, shared: { ...state.shared, skillId, skillLevel: 1, monsterId: null } };
        expect(arenaConfig(DATA, fixState(DATA, next)), `${job} ${skillId}`).not.toHaveProperty("reason");
      }
    }
  });
  it("怪挑不比自己高的；群體治癒只列不死系，隻數越多每隻越低", () => {
    for (const job of JOBS) {
      const start = startState(DATA, job, Math.max(25, minLevelFor(job)), null, null);
      const result = computeGroup(DATA, start.shared, start.groups[0], monsterOf(DATA, start));
      expect(result.ok && result.vs && result.vs.kills.avg, String(job)).toBeLessThanOrEqual(3);
      expect(monsterOf(DATA, start)!.lv, String(job)).toBeLessThanOrEqual(start.groups[0].level);
    }
    expect(arenaMobs(DATA.monsters, HEAL).every(monster => monster.und)).toBe(true);
    const state = startState(DATA, 230, 50, null, null);
    const cfg = arenaConfig(DATA, { ...state, shared: { ...state.shared, skillId: HEAL, skillLevel: 30, monsterId: 2230101 } });
    if ("reason" in cfg) throw new Error(cfg.reason);
    expect(cfg.byCount).toHaveLength(5);
    expect(cfg.byCount![4].hit.max).toBeLessThan(cfg.byCount![0].hit.max);
  });
  it("練功場存過的優先、再來抄計算機的；武器已經不在資料裡就用預設", () => {
    const mine = startState(DATA, 400, 25, null, null);
    const edited = { ...mine, groups: mine.groups.map(group => ({ ...group, weaponAtk: 77 })) as typeof mine.groups };
    expect(startState(DATA, 400, 25, edited, mine).groups[0].weaponAtk).toBe(77);
    expect(startState(DATA, 400, 25, null, edited).groups[0].weaponAtk).toBe(77);
    const gone = { ...edited, groups: edited.groups.map(group => ({ ...group, weaponId: 1 })) as typeof mine.groups };
    expect(startState(DATA, 400, 25, gone, null).groups[0].weaponAtk).toBeNull();
  });
  it("換等級：自動挑的怪跟著換、自己挑的留著", () => {
    const state = startState(DATA, 410, 30, null, null);
    expect(monsterOf(DATA, changeLevel(DATA, state, 60))!.lv).toBeGreaterThan(monsterOf(DATA, state)!.lv!);
    const own = { ...state, shared: { ...state.shared, monsterId: 210100 } };
    expect(changeLevel(DATA, own, 60).shared.monsterId).toBe(210100);
  });
  it("初心者、海盜先用盜賊 25 等並說明", () => {
    expect(arenaProfile({ job: 520, level: 40 })).toMatchObject({ job: 400, level: 25, note: expect.stringContaining("盜賊") });
    expect(arenaProfile({ job: -1, level: 0 }).note).toBeNull();
    expect(arenaProfile({ job: 231, level: 80 })).toEqual({ job: 231, level: 80, note: null });
  });
});

describe("練功場的存檔與成績", () => {
  it("每個職業各記一份、記得模式，不寫傷害計算機的存檔", () => {
    const storage = memory({ "ms-damage": "原本的" });
    saveArena(storage, defaultState(DATA, 400, 25, null), "full");
    saveArena(storage, defaultState(DATA, 100, 20, null), "simple");
    expect(Object.keys(readArena(storage).jobs).sort()).toEqual(["100", "400"]);
    expect(readArena(storage)).toMatchObject({ job: 100, mode: "simple" });
    expect(storage.data["ms-damage"]).toBe("原本的");
  });
  it("存檔壞掉當沒存過", () => {
    for (const raw of ["{", "[]", "null", '{"job":"x","jobs":{"400":{"shared":1}}}']) expect(readArena(memory({ "ms-arena": raw }))).toEqual({ job: null, mode: "simple", jobs: {}, extras: {} });
    expect(readArena(null).jobs).toEqual({});
  });
  it("同職業等級怪才比上一場，最好的一場先比隻數", () => {
    const storage = memory();
    expect(rememberRun(storage, RUN)).toMatchObject({ last: null, isBest: true });
    const next = rememberRun(storage, { ...RUN, kills: 26, damage: 5900 });
    expect(next.isBest).toBe(true);
    expect(compareText({ ...RUN, kills: 26, damage: 5900 }, next.last)).toBe("比上一場多打死 6 隻，總傷害多 18%");
    expect(rememberRun(storage, { ...RUN, kills: 5 })).toMatchObject({ isBest: false, best: { kills: 26 } });
    expect(rememberRun(storage, { ...RUN, monsterId: 210100 }).last).toBeNull();
  });
  it("平均幾次打死、10 分鐘經驗", () => {
    expect(usesPerKill(RUN)).toBeCloseTo(1.55);
    expect(usesPerKill({ ...RUN, kills: 0 })).toBeNull();
    expect(tenMinutes(RUN, DATA.expToNext).exp).toBe(5200);
  });
  it("分享連結來回一致；被亂改就當沒帶", () => {
    const state = startState(DATA, 400, 25, null, null);
    const hash = shareHash(state, { ...RUN, power: null, weaponId: state.groups[0].weaponId, monsterId: state.shared.monsterId! });
    const back = parseShare(hash)!;
    const learned = Object.fromEntries(Object.entries(state.groups[0].levels).filter(([, level]) => level > 0));
    expect(back.state.groups[0]).toEqual({ ...state.groups[0], levels: learned });
    expect(back.state.shared).toEqual(state.shared);
    expect(back.run).toMatchObject({ kills: 20, damage: 5000, best: 300 });
    expect(hash.length).toBeLessThan(500);
    for (const bad of ["", "#x=1", hash.replace("j=400", "j=520"), hash.replace(/l=\d+/, "l=-5"), hash.replace(/s=[\d.]+/, "s=1.2.NaN.4"), hash.replace(/r=[\d.]+/, "r=99999.1.1.1.1")]) expect(parseShare(bad), bad).toBeNull();
    expect(parseShare(hash.replace(/l=\d+/, "l=199"))!.run.level).toBe(120);
  });
});

describe("鍵盤設置", () => {
  it("換鍵；跟別的動作撞到就對調；第二組的被拿走", () => {
    expect(rebind(DEFAULT_KEYS, "attack", "KeyA")).toMatchObject({ keys: { attack: ["KeyA", "KeyZ"] }, swapped: null });
    const swap = rebind(DEFAULT_KEYS, "attack", "AltLeft");
    expect(swap).toMatchObject({ keys: { attack: ["AltLeft", "KeyZ"], jump: ["ControlLeft", "Space"] }, swapped: "jump" });
    expect(rebind(DEFAULT_KEYS, "attack", "Space").keys.jump).toEqual(["AltLeft"]);
    expect(actionOf(swap.keys, "ControlLeft")).toBe("jump");
    expect(DEFAULT_KEYS.attack).toEqual(["ControlLeft", "KeyZ"]);
  });
  it("系統鍵不給設；存壞了用預設", () => {
    for (const code of ["Escape", "Tab", "F5", "MetaLeft", ""]) expect(isBlocked(code)).toBe(true);
    expect(parseKeys(JSON.stringify(rebind(DEFAULT_KEYS, "jump", "KeyC").keys)).jump).toEqual(["KeyC", "Space"]);
    for (const raw of [null, "{", "{}", JSON.stringify({ ...DEFAULT_KEYS, jump: ["ArrowLeft"] })]) expect(parseKeys(raw)).toBe(DEFAULT_KEYS);
  });
});
