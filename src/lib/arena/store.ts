/**
 * 練功場存在這台瀏覽器的東西（不寫傷害計算機的 ms-damage）：
 * ms-arena＝每個職業的數值、上次用哪個職業、簡易或複雜；ms-arena-best＝最好成績；ms-arena-last＝上一場。
 */
import { parseDamageStore } from "../damage-store";
import { clampState, type CalcState } from "../damage-view";
import { isArenaJob } from "./jobs";
import { betterRun, isRun, runKey, type Run } from "./score";

type Store = Pick<Storage, "getItem" | "setItem">;
export type Mode = "simple" | "full";
export type ArenaSave = { job: number | null; mode: Mode; jobs: Record<string, CalcState> };

function read(storage: Store | null, key: string): unknown {
  try {
    return JSON.parse(storage?.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(storage: Store | null, key: string, value: unknown): void {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // 存不進去（隱私模式、空間滿了）就這次不記，照樣能玩
  }
}
const record = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

export function readArena(storage: Store | null): ArenaSave {
  const raw = record(read(storage, "ms-arena"));
  const jobs = Object.fromEntries(Object.entries(parseDamageStore(JSON.stringify(raw.jobs ?? null))).map(([job, state]) => [job, clampState(state)]));
  return { job: typeof raw.job === "number" && isArenaJob(raw.job) ? raw.job : null, mode: raw.mode === "full" ? "full" : "simple", jobs };
}
export function saveArena(storage: Store | null, state: CalcState, mode: Mode): void {
  write(storage, "ms-arena", { job: state.shared.job, mode, jobs: { ...readArena(storage).jobs, [state.shared.job]: state } });
}

/** 只記職業或簡易／複雜，不動數值（換職業、切模式時） */
export function saveChoice(storage: Store | null, choice: Partial<Pick<ArenaSave, "job" | "mode">>): void {
  write(storage, "ms-arena", { ...readArena(storage), ...choice });
}

/** 記一場：回上一場（同職業、等級、怪才拿來比）跟這是不是最好的一場 */
export function rememberRun(storage: Store | null, run: Run, keep = true): { last: Run | null; best: Run; isBest: boolean } {
  // keep=false：借別人的數值打的，不混進自己的成績
  if (!keep) return { last: null, best: run, isBest: true };
  const lasts = record(read(storage, "ms-arena-last"));
  const bests = record(read(storage, "ms-arena-best"));
  const key = runKey(run);
  const last = isRun(lasts[key]) ? (lasts[key] as Run) : null;
  const before = isRun(bests[key]) ? (bests[key] as Run) : null;
  const isBest = !before || betterRun(run, before);
  write(storage, "ms-arena-last", { ...lasts, [key]: run });
  if (isBest) write(storage, "ms-arena-best", { ...bests, [key]: run });
  return { last, best: isBest ? run : before, isBest };
}
