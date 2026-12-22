import { createHash } from "node:crypto";
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { hitChance, sureHitAccuracy } from "../../damage";
import { attackSkillIds, BASIC_ATTACK } from "../../damage-skills";
import { DATA } from "./data";
import { altSkills, arenaConfig, setupOf, startState, type Extra } from "../config";
import fx from "../fx.gen.json";
import { ARENA_JOB_GROUPS } from "../jobs";
import { DEFAULT_KEYS, parseKeys } from "../keys";
import { changes, mostlyMissed, type Run } from "../score";
import sprites from "../sprites.gen.json";
import { parseShare, shareHash } from "../share";
import { extraOf, readArena, rememberRun, saveArena, saveExtra } from "../store";
import { START, TERRAIN } from "../terrain";
import { COMBO_SECONDS, createWorld, NO_INPUT, step, type ArenaConfig, type Input, type World } from "../world";

const state = startState(DATA, 100, 30, null, null);
const score = (kills: number): Run => ({ job: 100, level: 30, monsterId: 1, weaponId: 1, power: null, damage: kills * 10, kills, exp: 0, best: 1, landed: 1 });
const config = (extra?: Extra) => arenaConfig(DATA, state, extra) as ArenaConfig;
const make = (patch: Partial<ArenaConfig> = {}, at = START) => createWorld({ ...config(), ...patch }, TERRAIN, 1, at);
const run = (world: World, input: Partial<Input>, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(world, { ...NO_INPUT, ...input });
};
const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value) };
};
/** 把一隻怪擺到面前打 */
const face = (world: World) => {
  const [mob] = world.mobs;
  world.mobs = [Object.assign(mob, { x: world.player.x + 40, y: world.player.y, line: world.player.line, dead: null, hp: world.cfg.mob.hp, stun: 99 })];
  return mob;
};

describe("打空（v3.24）", () => {
  it("命中到必中門檻是 100%，一半是 0，中間照比例", () => {
    const monster = { lv: 40, eva: 20 };
    const need = sureHitAccuracy(35, monster);
    expect(hitChance(need, 35, monster)).toBe(1);
    expect(hitChance(need / 2 - 1, 35, monster)).toBe(0);
    expect(hitChance(need * 0.75, 35, monster)).toBeCloseTo(0.5, 1);
    expect(hitChance(1, 1, { lv: 1, eva: 0 })).toBe(1);
  });
  it("沒填命中每下都中；法師填了也不算", () => {
    expect(config().hitRate).toBe(1);
    expect(config({ accuracy: 1, alt: null }).hitRate).toBe(0);
    const mage = arenaConfig(DATA, startState(DATA, 200, 30, null, null), { accuracy: 1, alt: null }) as ArenaConfig;
    expect(mage.hitRate).toBe(1);
  });
  it("打空：不扣血、跳 MISS、照樣算出手次數", () => {
    const world = make({ hitRate: 0 });
    const mob = face(world);
    run(world, { attack: true }, 2);
    expect(mob.hp).toBe(world.cfg.mob.hp);
    expect(world.stats).toMatchObject({ damage: 0, kills: 0 });
    expect(world.stats.missed).toBeGreaterThan(0);
    expect(world.stats.landed).toBeGreaterThan(0);
  });
});

describe("爬繩子", () => {
  const [x, top, bottom] = TERRAIN.ropes!.find(rope => rope[0] === 6)!;
  it("站在繩子下面按上抓得到，爬到頂站上平台", () => {
    const world = make({}, { x, y: 455 });
    world.mobs = [];
    run(world, { up: true }, 0.1);
    expect(world.player.rope).not.toBeNull();
    expect(world.player.y).toBeLessThanOrEqual(bottom);
    run(world, { up: true }, 4);
    expect(world.player).toMatchObject({ rope: null, y: 185 });
    expect(Math.abs(world.player.y - top)).toBeLessThan(30);
  });
  it("在平台上按下往下爬，爬到底會落地；爬的時候不能出手", () => {
    const world = make({}, { x, y: 185 });
    world.mobs = [];
    run(world, { down: true }, 0.5);
    expect(world.player.rope).not.toBeNull();
    run(world, { attack: true }, 0.5);
    expect(world.stats.casts).toBe(0);
    run(world, { down: true }, 4);
    expect(world.player).toMatchObject({ rope: null, y: 455 });
  });
  it("跳＋方向放手；只按跳不會掉", () => {
    const world = make({}, { x, y: 455 });
    world.mobs = [];
    run(world, { up: true }, 0.8);
    run(world, { jump: true }, 0.2);
    expect(world.player.rope).not.toBeNull();
    run(world, {}, 0.1);
    run(world, { jump: true, right: true }, 0.1);
    expect(world.player.rope).toBeNull();
    expect(world.player.x).toBeGreaterThan(x);
  });
  it("爬上去之後照樣能走、能打", () => {
    const world = make({}, { x, y: 455 });
    world.mobs = [];
    run(world, { up: true }, 4);
    run(world, { right: true }, 0.4);
    expect(world.player.x).toBeGreaterThan(x + 30);
    run(world, { attack: true }, 0.2);
    expect(world.stats.casts).toBe(1);
  });
  it("鏡頭裡每一條都爬得上去", () => {
    expect(TERRAIN.ropes!.length).toBeGreaterThanOrEqual(3);
    for (const [ropeX, ropeTop, ropeBottom] of TERRAIN.ropes!) {
      const floor = TERRAIN.lines.filter(line => ropeX >= line[0] && ropeX <= line[1] && line[2] >= ropeBottom - 5).sort((a, b) => a[2] - b[2])[0];
      const world = make({}, { x: ropeX, y: floor[2] });
      world.mobs = [];
      run(world, { up: true }, 4);
      expect(world.player.line, `x=${ropeX}`).not.toBeNull();
      expect(Math.abs(world.player.y - ropeTop), `x=${ropeX}`).toBeLessThanOrEqual(30);
    }
  });
});

describe("第二招、連殺", () => {
  it("第二招用自己的數值；沒設就按了沒反應", () => {
    const alt = altSkills(DATA, state)[0];
    const cfg = config({ accuracy: 0, alt });
    expect(alt).not.toBe(state.shared.skillId);
    expect(cfg.alt!.hit).not.toEqual(cfg.hit);
    const world = createWorld(cfg, TERRAIN, 1, START);
    run(world, { attack2: true }, 0.1);
    expect(world.player.move).toBe(1);
    const none = make();
    run(none, { attack2: true }, 0.5);
    expect(none.stats.casts).toBe(0);
  });
  it("6 秒內接著打死算連殺，斷掉從 1 開始，最多幾連會記著", () => {
    const world = make({ hit: { min: 99999, max: 99999 }, crit: null });
    const kill = () => {
      face(world);
      const before = world.stats.kills;
      while (world.stats.kills === before) step(world, { ...NO_INPUT, attack: true });
    };
    kill();
    kill();
    expect(world.combo.count).toBe(2);
    world.mobs = [];
    run(world, {}, COMBO_SECONDS + 1);
    world.mobs = make().mobs;
    kill();
    expect(world.combo.count).toBe(1);
    expect(world.stats.streak).toBe(2);
  });
});

describe("存檔、按鍵、連結", () => {
  it("命中跟第二招每個職業各記一份，存數值不會洗掉", () => {
    const storage = memory();
    saveExtra(storage, 100, { accuracy: 88, alt: 1001005 });
    saveArena(storage, state, "full");
    const saved = readArena(storage);
    expect(extraOf(saved.extras, 100)).toEqual({ accuracy: 88, alt: 1001005 });
    expect(extraOf(saved.extras, 400)).toEqual({ accuracy: 0, alt: null });
    expect(saved.jobs[100]).toBeTruthy();
  });
  it("前五名照打死幾隻排；以前只記最好一場的接得上", () => {
    const storage = memory();
    storage.setItem("ms-arena-best", JSON.stringify({ "100-30-1": score(20) }));
    let top: Run[] = [];
    for (const kills of [3, 9, 5, 7, 1, 8]) ({ top } = rememberRun(storage, score(kills)));
    expect(top.map(entry => entry.kills)).toEqual([20, 9, 8, 7, 5]);
    expect(rememberRun(storage, score(99), false).top).toEqual([]);
  });
  it("以前改過的按鍵還在，新動作補上沒人用的鍵", () => {
    const { attack2: _a, up: _u, ...old } = { ...DEFAULT_KEYS, attack: ["KeyA"], jump: ["ShiftLeft"], down: ["ArrowUp"] };
    const keys = parseKeys(JSON.stringify(old));
    expect(keys).toMatchObject({ attack: ["KeyA"], jump: ["ShiftLeft"], attack2: ["KeyX"], up: ["KeyE"] });
  });
  it("分享連結帶命中跟第二招；亂改的當沒填", () => {
    const hash = shareHash(state, { ...score(5), monsterId: state.shared.monsterId! }, { accuracy: 70, alt: 1001005 });
    expect(parseShare(hash)!.extra).toEqual({ accuracy: 70, alt: 1001005 });
    expect(parseShare(hash.replace("y=70", "y=-9"))!.extra.accuracy).toBe(0);
  });
});

it("練功場每一招都有特效圖（新開技能要跑 scripts/arena-fx.mjs）", () => {
  const ids = new Set(ARENA_JOB_GROUPS.flatMap(group => group.options.flatMap(option => attackSkillIds(DATA.skills, option.id))));
  ids.delete(BASIC_ATTACK);
  for (const id of ids) {
    expect(Object.keys((fx as Record<string, object>)[id] ?? {}).length, String(id)).toBeGreaterThan(0);
    expect(fs.existsSync(`public/arena/fx-${id}.webp`), String(id)).toBe(true);
  }
});

describe("審查後補的（v3.24）", () => {
  const x = TERRAIN.ropes!.find(rope => rope[2] > 300 && rope[2] < 455)![0];
  it("按著上也能跳開繩子，不會下一格又抓回去", () => {
    const world = make({}, { x, y: 455 });
    world.mobs = [];
    run(world, { up: true }, 1);
    expect(world.player.rope).not.toBeNull();
    run(world, { up: true, right: true, jump: true }, 0.3);
    expect(world.player.rope).toBeNull();
    expect(world.player.x).toBeGreaterThan(x + 16);
  });
  it("按著攻擊連打時，點一下第二招也出得來", () => {
    const base = config();
    const world = make({ alt: { ...base, ms: base.ms } });
    world.mobs = [];
    run(world, { attack: true }, 0.1);
    run(world, { attack: true, attack2: true }, 0.05);
    run(world, { attack: true }, base.ms / 1000);
    expect(world.player.move).toBe(1);
  });
  it("怪不會走到玩家到不了的地方", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const world = createWorld(config(), TERRAIN, seed, START);
      for (let i = 0; i < 60 * 59; i++) {
        step(world, NO_INPUT);
        for (const mob of world.mobs) if (mob.dead === null && (mob.x < TERRAIN.left || mob.x > TERRAIN.right)) throw new Error(`${seed}: ${mob.x}`);
      }
    }
  });
  it("並排只列改過的那幾格；舊成績沒記就不猜", () => {
    const name = (id: number) => String(id);
    const before = { ...score(5), setup: setupOf(state, { accuracy: 0, alt: null }, name, null) };
    const after = { ...score(6), setup: setupOf(state, { accuracy: 60, alt: null }, name, null) };
    expect(changes(after, before)).toEqual([["命中", "60", "沒填"]]);
    expect(changes(after, score(5))).toEqual([]);
  });
  it("一隻都沒打死：打空造成的跟傷害不夠分得開", () => {
    expect(mostlyMissed({ ...score(0), landed: 10, missed: 9 })).toBe(true);
    expect(mostlyMissed({ ...score(0), landed: 10, missed: 1 })).toBe(false);
    expect(mostlyMissed({ ...score(0), landed: 0 })).toBe(false);
  });
  it("朋友連結帶得到用哪招", () => {
    const hash = shareHash(state, { ...score(5), monsterId: state.shared.monsterId! });
    expect(parseShare(hash)!.run.skillId).toBe(state.shared.skillId);
  });
  it("圖的網址帶內容雜湊：換圖不換雜湊會拿新座標切舊圖", () => {
    const hash = (file: string) => createHash("sha1").update(fs.readFileSync(`public/arena/${file}`)).digest("hex").slice(0, 8);
    for (const { src } of [...Object.values(sprites.heroes), ...Object.values(sprites.mobs)]) expect(src).toBe(`${src.split("?")[0]}?v=${hash(src.split("?")[0].split("/").pop()!)}`);
    for (const [id, info] of Object.entries(fx as Record<string, { v?: string }>)) expect(info.v, id).toBe(hash(`fx-${id}.webp`));
  });
});
