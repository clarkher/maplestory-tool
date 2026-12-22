import { describe, expect, it } from "vitest";
import { advance, createWorld, NO_INPUT, ROUND_SECONDS, step, targetsOf, type ArenaConfig, type Input, type Terrain, type World } from "../world";

const FLAT: Terrain = { lines: [[-1000, 1000, 0]], spawns: [-900, -600, -300, 300, 600, 900].map(x => [x, 0]), left: -1000, right: 1000 };
const STAIRS: Terrain = { lines: [[-500, 2000, 455], [174, 1086, 425], [186, 1074, 365], [276, 984, 305]], spawns: [[-400, 455], [1900, 455]], left: -500, right: 2000 };
const CFG: ArenaConfig = {
  hit: { min: 60, max: 100 }, crit: { min: 120, max: 200 }, critRate: 0.4, hits: 2, ms: 600, maxTargets: 1, reach: 350, around: false, ranged: false,
  byCount: null, splash: null, mob: { hp: 1e9, exp: 26, speed: 0, half: 20 },
};
const press = (part: Partial<Input>): Input => ({ ...NO_INPUT, ...part });
const run = (world: World, input: Input, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(world, input);
};
/** 只留一隻，放在指定位置 */
const only = (world: World, ...xs: number[]) => {
  world.mobs.forEach((mob, i) => {
    if (i < xs.length) Object.assign(mob, { x: xs[i], y: world.player.y, dir: 1, dead: null, line: world.player.line });
    else mob.dead = -1e9;
  });
};

describe("練功場規則", () => {
  it("同樣的種子跟按鍵，結果一模一樣", () => {
    const play = () => {
      const world = createWorld({ ...CFG, mob: { ...CFG.mob, hp: 240, speed: 70 } }, FLAT, 7, { x: 0, y: 0 });
      for (let i = 0; i < 3600; i++) step(world, press({ attack: true, right: i % 400 < 200, left: i % 400 >= 200, jump: i % 90 === 0 }));
      return world;
    };
    const a = play();
    expect(a.stats).toEqual(play().stats);
    expect(a.stats.kills).toBeGreaterThan(5);
  });

  it("60 秒剛好結束，之後不動", () => {
    const world = createWorld(CFG, FLAT, 1, { x: 0, y: 0 });
    run(world, NO_INPUT, ROUND_SECONDS - 0.1);
    expect(world.over).toBe(false);
    run(world, NO_INPUT, 0.1);
    expect(world.over).toBe(true);
    expect(world.left).toBe(0);
    const x = world.player.x;
    run(world, press({ right: true }), 1);
    expect(world.player.x).toBe(x);
  });

  it("平均每下跟公式差 3% 以內（爆擊每下各自擲）", () => {
    let damage = 0;
    let hits = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const world = createWorld(CFG, FLAT, seed, { x: 0, y: 0 });
      only(world, 100);
      while (!world.over) {
        world.mobs[0].x = 100;
        world.player.x = 0;
        step(world, press({ attack: true }));
      }
      damage += world.stats.damage;
      hits += world.stats.landed * 2;
    }
    expect(hits).toBeGreaterThan(2000);
    expect(Math.abs(damage / hits / (80 * 0.6 + 160 * 0.4) - 1)).toBeLessThan(0.03);
  });

  it("出手間隔照計算機的毫秒", () => {
    const world = createWorld(CFG, FLAT, 1, { x: 0, y: 0 });
    run(world, press({ attack: true }), 6);
    expect(world.stats.casts).toBeGreaterThanOrEqual(10);
    expect(world.stats.casts).toBeLessThanOrEqual(11);
  });

  it("總傷害不算溢出，最痛一下算跳出來的數字", () => {
    const world = createWorld({ ...CFG, hits: 1, critRate: 0, mob: { ...CFG.mob, hp: 50, exp: 10 } }, FLAT, 3, { x: 0, y: 0 });
    only(world, 60);
    run(world, press({ attack: true }), 0.5);
    expect(world.stats).toMatchObject({ damage: 50, kills: 1, exp: 10 });
    expect(world.stats.best).toBeGreaterThanOrEqual(60);
  });

  it("單體只打面前最近一隻；周圍的招兩邊都打、不超過上限", () => {
    const world = createWorld(CFG, FLAT, 1, { x: 0, y: 0 });
    only(world, 200, 80, -40, -300);
    expect(targetsOf(world).map(mob => mob.id)).toEqual([1]);
    world.cfg = { ...CFG, around: true, reach: 250, maxTargets: 6 };
    expect(targetsOf(world).map(mob => mob.id)).toEqual([2, 1, 0]);
    world.cfg = { ...world.cfg, maxTargets: 2 };
    expect(targetsOf(world)).toHaveLength(2);
  });

  it("死掉 5 秒後在離角色 300 以上的地方重生", () => {
    const world = createWorld({ ...CFG, mob: { ...CFG.mob, hp: 1 } }, FLAT, 5, { x: 300, y: 0 });
    only(world, 340);
    run(world, press({ attack: true }), 0.5);
    expect(world.mobs[0].dead).not.toBeNull();
    run(world, NO_INPUT, 4);
    expect(world.mobs[0].dead).not.toBeNull();
    run(world, NO_INPUT, 1.2);
    expect(world.mobs[0].dead).toBeNull();
    expect(Math.abs(world.mobs[0].x - world.player.x)).toBeGreaterThanOrEqual(300);
  });

  it("碰到怪會彈開、無敵 1.5 秒，時間照跑", () => {
    const world = createWorld(CFG, FLAT, 1, { x: 0, y: 0 });
    only(world, 10);
    run(world, NO_INPUT, 1.4);
    expect(world.player.x).toBe(0);
    run(world, NO_INPUT, 0.2);
    expect(world.player.x).toBeLessThan(0);
    expect(world.player.safe).toBeGreaterThan(1);
  });

  it("從地面一階一階跳得到最上面那層，按下＋跳會落下來", () => {
    const world = createWorld(CFG, STAIRS, 1, { x: 150, y: 455 });
    world.mobs.forEach(mob => (mob.dead = -1e9));
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 12; i++) {
      step(world, press({ right: true, jump: true }));
      if (world.player.line !== null) seen.add(world.player.y);
      if (world.player.line !== null && world.player.y === 305) break;
    }
    expect([...seen]).toContain(305);
    run(world, press({ down: true, jump: true }), 0.4);
    expect(world.player.y).toBeGreaterThan(305);
  });

  it("切走分頁很久再回來，一次最多補 5 步", () => {
    const world = createWorld(CFG, FLAT, 1, { x: 0, y: 0 });
    expect(advance(world, NO_INPUT, 30)).toBe(5);
    expect(world.t).toBeLessThan(0.1);
    expect(advance(world, NO_INPUT, 0.001)).toBe(0);
  });
});
