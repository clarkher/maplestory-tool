/** 弓箭手村東部小山能打的範圍：只用中間那一段、爬得到的高度以內（v3.24 能爬梯子，多收樹上那一層），再高的放了怪也走不到 */
import map from "./map.gen.json";
import type { Terrain } from "./world";

const LEFT = -330;
const RIGHT = 1420;
const TOP = -60;
export const TERRAIN: Terrain = {
  lines: map.lines as Terrain["lines"],
  spawns: (map.spawns as Terrain["spawns"]).filter(([x, y]) => y >= TOP && x > LEFT + 40 && x < RIGHT - 40),
  ropes: (map.ropes as Terrain["ropes"])!.filter(([x, top]) => top >= TOP && x > LEFT && x < RIGHT),
  left: LEFT,
  right: RIGHT,
};
export const START = { x: 420, y: 455 };
