/**
 * 練功場存在這台瀏覽器的東西（不寫傷害計算機的 ms-damage）：
 * ms-arena＝每個職業的數值（extras＝命中跟第二招）、上次用哪個職業、簡易或複雜；ms-arena-best＝最好成績；ms-arena-last＝上一場；
 * ms-arena-top＝前五名；ms-arena-sound＝0 就是關聲音。
 */
import { parseDamageStore } from "../damage-store";
import { clampState, type CalcState } from "../damage-view";
import { NO_EXTRA, type Extra } from "./config";
import { isArenaJob } from "./jobs";
import { betterRun, isRun, runKey, topRuns, type Run } from "./score";

type Store = Pick<Storage, "getItem" | "setItem">;
export type Mode = "simple" | "full";
export const ACCURACY_MAX = 999;
export type ArenaSave = { job: number | null; mode: Mode; jobs: Record<string, CalcState>; extras: Record<string, Extra> };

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
  const extras = Object.fromEntries(Object.entries(record(raw.extras)).map(([job, value]) => {
    const { accuracy, alt } = record(value);
    const whole = (n: unknown, max: number) => (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max ? n : null);
    return [job, { accuracy: whole(accuracy, ACCURACY_MAX) ?? 0, alt: whole(alt, 99_999_999) }];
  }));
  return { job: typeof raw.job === "number" && isArenaJob(raw.job) ? raw.job : null, mode: raw.mode === "full" ? "full" : "simple", jobs, extras };
}
export function saveArena(storage: Store | null, state: CalcState, mode: Mode): void {
  const old = readArena(storage);
  write(storage, "ms-arena", { ...old, job: state.shared.job, mode, jobs: { ...old.jobs, [state.shared.job]: state } });
}
export function saveExtra(storage: Store | null, job: number, extra: Extra): void {
  const old = readArena(storage);
  write(storage, "ms-arena", { ...old, extras: { ...old.extras, [job]: extra } });
}
export const extraOf = (extras: Record<string, Extra>, job: number): Extra => extras[job] ?? NO_EXTRA;

/** 沒存過＝開 */
export const readSound = (storage: Store | null): boolean => read(storage, "ms-arena-sound") !== 0;
export const saveSound = (storage: Store | null, on: boolean): void => write(storage, "ms-arena-sound", on ? 1 : 0);

/** 只記職業或簡易／複雜，不動數值（換職業、切模式時） */
export function saveChoice(storage: Store | null, choice: Partial<Pick<ArenaSave, "job" | "mode">>): void {
  write(storage, "ms-arena", { ...readArena(storage), ...choice });
}

/** 記一場：回上一場（同職業、等級、怪才拿來比）跟這是不是最好的一場 */
export function rememberRun(storage: Store | null, run: Run, keep = true): { last: Run | null; best: Run; isBest: boolean; top: Run[] } {
  // keep=false：借別人的數值打的，不混進自己的成績
  if (!keep) return { last: null, best: run, isBest: true, top: [] };
  const lasts = record(read(storage, "ms-arena-last"));
  const bests = record(read(storage, "ms-arena-best"));
  const key = runKey(run);
  const last = isRun(lasts[key]) ? (lasts[key] as Run) : null;
  const before = isRun(bests[key]) ? (bests[key] as Run) : null;
  const isBest = !before || betterRun(run, before);
  write(storage, "ms-arena-last", { ...lasts, [key]: run });
  if (isBest) write(storage, "ms-arena-best", { ...bests, [key]: run });
  const tops = record(read(storage, "ms-arena-top"));
  // 以前沒記前五名：先把記著的最好一場放進去
  const listed = Array.isArray(tops[key]) ? (tops[key] as unknown[]).filter(isRun) : before ? [before] : [];
  const top = topRuns(listed, run);
  write(storage, "ms-arena-top", { ...tops, [key]: top });
  return { last, best: isBest ? run : before, isBest, top };
}
