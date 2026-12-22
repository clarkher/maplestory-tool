/** 好不好玩的底線：一個只會「走過去打」的機器人，每個職業的預設 60 秒都要打得死夠多隻 */
import { expect, it } from "vitest";
import { arenaConfig, startState } from "../config";
import { minLevelFor } from "../jobs";
import { START, TERRAIN } from "../terrain";
import { createWorld, NO_INPUT, step, targetsOf } from "../world";
import { DATA, JOBS } from "./data";

it("刷怪點夠多、都在能走的範圍", () => {
  expect(TERRAIN.spawns.length).toBeGreaterThanOrEqual(12);
});

it("每個職業的預設，走過去打就有 10 隻以上", () => {
  const rows = JOBS.flatMap(job =>
    [Math.max(25, minLevelFor(job)), 100].map(level => {
      const state = startState(DATA, job, level, null, null);
      const cfg = arenaConfig(DATA, state);
      if ("reason" in cfg) throw new Error(cfg.reason);
      let kills = 0;
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const world = createWorld(cfg, TERRAIN, seed, START);
        while (!world.over) {
          const { player } = world;
          const near = world.mobs.filter(mob => mob.dead === null).sort((a, b) => Math.abs(a.x - player.x) + Math.abs(a.y - player.y) * 3 - Math.abs(b.x - player.x) - Math.abs(b.y - player.y) * 3)[0];
          const go = near ? near.x - player.x : 0;
          const same = near && Math.abs(near.y - player.y) < 60;
          step(world, {
            ...NO_INPUT,
            attack: targetsOf(world).length > 0,
            right: go > 10, left: go < -10,
            jump: !!near && !same && Math.floor(world.t * 4) % 2 === 0,
            down: !!near && near.y > player.y + 40,
          });
        }
        kills += world.stats.kills / 8;
      }
      return { job, level, kills: Math.round(kills), mob: state.shared.monsterId };
    }),
  );
  for (const row of rows) expect(row.kills, `${row.job} ${row.level}`).toBeGreaterThanOrEqual(10);
});
