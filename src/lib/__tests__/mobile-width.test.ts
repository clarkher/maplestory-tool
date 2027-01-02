/**
 * 手機爆版（v3.48）：grid 在手機是一欄、又沒寫 grid-cols-1 時，那一欄會被裡面不換行的字（truncate）撐到比螢幕寬。
 * 刷寶物頁 375 寬的手機被撐到 651。裡面有 truncate 的清單，手機那一欄一定要寫 grid-cols-1（＝minmax(0,1fr)）。
 */
import fs from "node:fs";
import { expect, it } from "vitest";

const LISTS = ["src/app/plan/farm/FarmPlanner.tsx", "src/app/plan/train/TrainPlanner.tsx"];

it.each(LISTS)("%s：手機一欄的清單有寫 grid-cols-1", file => {
  const grids = fs.readFileSync(file, "utf8").match(/className="grid [^"]*sm:grid-cols-[^"]*"/g) ?? [];
  expect(grids.length).toBeGreaterThan(0);
  for (const grid of grids) expect(grid).toMatch(/[ "]grid-cols-1 /);
});
