/** 弓箭手村東部小山能打的範圍：只用中間那一段、離地面三四層以內，太高太遠的地方放了怪也走不到 */
import map from "./map.gen.json";
import type { Terrain } from "./world";

const LEFT = -330;
const RIGHT = 1420;
const TOP = 155;
export const TERRAIN: Terrain = {
  lines: map.lines as Terrain["lines"],
  spawns: (map.spawns as Terrain["spawns"]).filter(([x, y]) => y >= TOP && x > LEFT + 40 && x < RIGHT - 40),
  left: LEFT,
  right: RIGHT,
};
export const START = { x: 420, y: 455 };
