import { baseJob, LEVEL_CAP, minLevelFor, skillJobGroups } from "../jobs";
import type { Profile } from "../types";

export { baseJob, minLevelFor };
/** 海盜不開：出手時間查不到 */
const OPEN = new Set([100, 200, 300, 400]);
export const isArenaJob = (job: number) => job > 0 && OPEN.has(baseJob(job));
export const ARENA_JOB_GROUPS = skillJobGroups()
  .map(group => ({ ...group, options: group.options.filter(option => isArenaJob(option.id)) }))
  .filter(group => group.options.length > 0);

export const clampJobLevel = (job: number, level: number) => Math.min(LEVEL_CAP, Math.max(minLevelFor(job), Math.round(level) || 1));

/** 站上存的角色 → 練功場用的；沒存、初心者、海盜先用盜賊 25 等（note 是要寫給人看的說明） */
export function arenaProfile(profile: Profile): { job: number; level: number; note: string | null } {
  if (isArenaJob(profile.job)) return { job: profile.job, level: clampJobLevel(profile.job, profile.level), note: null };
  return { job: 400, level: 25, note: profile.job >= 0 ? "練功場還沒有這個職業，先用盜賊" : null };
}
