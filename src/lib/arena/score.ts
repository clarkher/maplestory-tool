/** 練功場一場的成績 */
import { ROUND_SECONDS, type Stats } from "./world";

export type Run = { job: number; level: number; monsterId: number; weaponId: number | null; power: number | null } & Omit<Stats, "casts" | "missed" | "streak"> & {
  /** v3.24 才開始記，舊成績沒有 */
  skillId?: number; streak?: number; missed?: number;
  /** 這一場填的數值（看得懂的字），兩場並排時只列不一樣的 */
  setup?: Record<string, string> };

export const runKey = (run: Run) => `${run.job}-${run.level}-${run.monsterId}`;
export const betterRun = (a: Run, b: Run) => a.kills > b.kills || (a.kills === b.kills && a.damage > b.damage);

const NUMBERS = ["job", "level", "monsterId", "damage", "kills", "exp", "best", "landed"] as const;
export function isRun(value: unknown): value is Run {
  if (typeof value !== "object" || value === null) return false;
  const run = value as Record<string, unknown>;
  return NUMBERS.every(key => typeof run[key] === "number" && Number.isFinite(run[key]) && (run[key] as number) >= 0);
}

/** 兩場哪裡不一樣：[項目, 這一場, 另一場]；舊成績沒記的不猜 */
export function changes(now: Run, other: Run): Array<[string, string, string]> {
  const [a, b] = [now.setup, other.setup];
  if (!a || !b || typeof b !== "object") return [];
  return Object.keys(a).filter(key => typeof b[key] === "string" && a[key] !== b[key]).map(key => [key, a[key], b[key]]);
}
/** 一隻都沒打死是因為打空，不是傷害不夠 */
export const mostlyMissed = (run: Run) => run.kills === 0 && (run.missed ?? 0) * 2 >= Math.max(1, run.landed);

/** 自己的前幾名（同職業、等級、怪） */
export const TOP_COUNT = 5;
export const topRuns = (runs: Run[], run: Run): Run[] => [...runs, run].sort((a, b) => b.kills - a.kills || b.damage - a.damage).slice(0, TOP_COUNT);

/** 平均幾次打死；一隻都沒打死回 null */
export const usesPerKill = (run: Run) => (run.kills > 0 ? run.landed / run.kills : null);

/** 照這速度打 10 分鐘：多少經驗、占這一級升級經驗幾 %（滿等 null） */
export function tenMinutes(run: Run, expToNext: number[]): { exp: number; percent: number | null } {
  const exp = run.exp * (600 / ROUND_SECONDS);
  const need = expToNext[run.level];
  return { exp, percent: need ? (exp / need) * 100 : null };
}

/** 「比上一場多打死 6 隻，總傷害多 18%」；一模一樣寫「跟上一場一樣」 */
export function compareText(now: Run, last: Run | null): string | null {
  if (!last) return null;
  const kills = now.kills - last.kills;
  const percent = last.damage > 0 ? Math.round((now.damage / last.damage - 1) * 100) : 0;
  const parts = [
    kills ? `${kills > 0 ? "多" : "少"}打死 ${Math.abs(kills)} 隻` : null,
    percent ? `總傷害${percent > 0 ? "多" : "少"} ${Math.abs(percent)}%` : null,
  ].filter(Boolean);
  return parts.length ? `比上一場${parts.join("，")}` : "跟上一場差不多";
}
