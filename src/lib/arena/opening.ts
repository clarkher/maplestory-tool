/**
 * 練功場開場那張卡上的字（v3.50）。
 * 第一次來的人（沒存過角色、沒存過練功場設定）看到的那一份，建置時就算好寫進 html，一進頁面就有字、不用等資料；
 * 算法跟瀏覽器那邊（Arena.tsx 的 Game）走同一套函式，資料改了兩邊一起變。
 */
import { withLeafWeapons, type CalcData, type CalcState } from "../damage-view";
import { jobOption } from "../jobs";
import { jobLineage } from "../planner";
import { monsterOf, startState } from "./config";
import { arenaProfile } from "./jobs";

export type OpeningText = { monster: string; title: string; note: string | null };

/** 卡上第二行：職業 等級・武器・招式 */
export function openingTitle(data: CalcData, state: CalcState): string {
  const [group] = state.groups;
  const weapon = data.gear.weapons.find(entry => entry.id === group.weaponId);
  const skill = data.skills.get(state.shared.skillId);
  return `${jobOption(state.shared.job)?.name ?? ""} ${group.level} 等・${weapon?.n ?? ""}・${skill?.n ?? "普通攻擊"}`;
}

/** 什麼都沒存過的人會看到的開場（all：整包計算資料，攻略只拿這個職業一路上來的，跟瀏覽器載的一樣） */
export function firstOpening(all: CalcData): OpeningText {
  const start = arenaProfile({ level: 0, job: -1 });
  const guides = Object.fromEntries(jobLineage(start.job).filter(code => code > 0).map(code => [code, all.guides[code]]));
  const data = withLeafWeapons({ ...all, guides });
  const state = startState(data, start.job, start.level, null, null);
  return { monster: monsterOf(data, state)?.n ?? "", title: openingTitle(data, state), note: start.note };
}
