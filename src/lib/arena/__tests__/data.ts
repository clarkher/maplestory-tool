/** 測試用：直接讀 public/data 的真資料（跟 damage-view.test.ts 同一種讀法） */
import fs from "node:fs";
import { withLeafWeapons, type CalcData } from "../../damage-view";
import type { GuideJob, Skill } from "../../types";

const read = <T>(file: string) => JSON.parse(fs.readFileSync(`public/data/${file}`, "utf8")) as T;
const JOBS = [100, 110, 111, 120, 121, 130, 131, 200, 210, 211, 220, 221, 230, 231, 300, 310, 311, 320, 321, 400, 410, 411, 420, 421];
export const DATA: CalcData = withLeafWeapons({
  gear: read("gear.json"),
  skills: new Map(read<Skill[]>("skills.json").map(skill => [skill.id, skill])),
  guides: Object.fromEntries(JOBS.map(job => [job, read<GuideJob>(`guides/${job}.json`)])),
  monsters: read("monsters.json"),
  maps: read("maps.json"),
  training: read("training.json"),
  expToNext: read<{ expTable: { toNext: number[] } }>("guides/common.json").expTable.toNext,
});
export { JOBS };
