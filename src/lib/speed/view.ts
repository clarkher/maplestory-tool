// src/lib/speed/view.ts
/**
 * 練功測速頁（src/app/plan/speed）畫面上的字跟要送出去的資料：純函式，頁面只管接線。
 */
import { formatNumber } from "@/lib/format";
import { jobOption, LEVEL_CAP } from "@/lib/jobs";
import type { MemberExp } from "./party-exp";
import type { RunPayload } from "./server/rules";
import type { SpeedParty } from "./settings";
import { durationMs, startManual, switchMode, type Mode, type Segment, type Step, type Tracker } from "./tracker";

/** 隊伍最多 6 人：自己＋其他 5 人；等級 1～等級上限（跟 settings.ts、伺服器的檢查一樣） */
export const MAX_OTHERS = 5;
const MAX_LEVEL = LEVEL_CAP;

/** 經驗占這一級的幾 %：用讀到的經驗 ÷ 經驗表算，不用畫面認的 % 數字（那幾位比較容易認錯）；表裡沒有這級回 null */
export function levelPercent(exp: number, level: number, toNext: number[]): number | null {
  const need = toNext[level];
  return need ? (exp / need) * 100 : null;
}

/** 職業名；初心者（0）不在轉職表裡，另外寫 */
export function jobName(job: number | null): string | null {
  if (job === null) return null;
  if (job === 0) return "初心者";
  return jobOption(job)?.name ?? null;
}

/** 隊友等級欄打的字：1～等級上限的整數才算，其他（空的、小數、超過）回 null */
export function partyLevel(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const level = Number(trimmed);
  return level >= 1 && level <= MAX_LEVEL ? level : null;
}

/**
 * 組隊卡的草稿 → 存進這台電腦（也拿來算經驗）的組隊設定，一定合法：
 * 空的、打到一半、超過範圍的格子不存（畫面上照樣留著），打怪的人照著挪到同一位隊友身上；
 * 打怪的那一格還沒填好就先算自己打。不能把不合法的等級存進去：重新整理時那一格會被濾掉，打怪的人就位移到別人身上。
 */
export function draftParty(on: boolean, drafts: string[], hitter: number): SpeedParty {
  const others: number[] = [];
  let kept = 0;
  drafts.forEach((text, i) => {
    const level = partyLevel(text);
    if (level === null || others.length >= MAX_OTHERS) return;
    others.push(level);
    if (hitter === i + 1) kept = others.length;
  });
  return { on, others, hitter: kept };
}

/** 刪掉第 removed 個隊友（others 的索引）後，打怪的人（0＝自己，i≥1＝others[i−1]）要指到誰 */
export function hitterAfterRemove(hitter: number, removed: number): number {
  const row = removed + 1;
  if (hitter === row) return 0;
  return hitter > row ? hitter - 1 : hitter;
}

export type SpeedStatus = "idle" | "waiting" | "reading" | "lost";

/**
 * 手動模式的按鈕：分享中（認得到或一時認不到畫面都算）還沒開始給「開始」；計時中一定給「停止」——
 * 畫面一張認不到就把「停止」藏起來，玩家會以為已經停了、也沒辦法停。
 */
export function manualControl(mode: Mode, manualOn: boolean, sharing: boolean): "start" | "stop" | null {
  if (mode !== "manual") return null;
  if (manualOn) return "stop";
  return sharing ? "start" : null;
}

/** 控制卡下面那行狀態。手動計時中認不到畫面要寫明「還在計時」，不能看起來像停了 */
export function statusLine(s: { status: SpeedStatus; bar: boolean; exp: boolean; mode: Mode; manualOn: boolean; running: boolean }): string {
  if (s.status === "idle") return "還沒分享畫面";
  if (s.status === "lost") return "分享停了，再按一次「分享遊戲畫面」";
  const counting = s.mode === "manual" && s.manualOn;
  const prefix = counting ? "手動計時中，" : "";
  if (s.status === "waiting" || !s.bar) return `${prefix}認不到遊戲畫面：選楓之谷的視窗、別縮到最小`;
  if (!s.exp) return `${prefix}讀不到經驗：視窗太小或被擋住，放大一點`;
  if (s.mode === "manual" && !s.manualOn) return "讀到了，按「開始計算」就開始算";
  if (!s.running) return counting ? "手動計時中" : "等經驗一動就開始算";
  return "量中";
}

/**
 * 一段存好之後要補什麼（11/02 使用者：結束之後缺 ID 或圖，請選或略過）：
 * 沒認出地圖就問地圖；沒填角色 ID、而且玩家沒勾過「下次不要再問我」就問 ID。
 */
export function fillNeeds(saved: { mapId: number | null; charId: string | null }, askId: boolean): { map: boolean; id: boolean } {
  return { map: saved.mapId === null, id: saved.charId === null && askId };
}

/** 算經驗、存紀錄實際用到的隊伍：沒勾、勾了但沒填隊友都是單練（null） */
function effectiveParty(party: SpeedParty): { others: number[]; hitter: number } | null {
  return party.on && party.others.length ? { others: party.others, hitter: party.hitter } : null;
}

/**
 * 兩個組隊設定算起來是不是同一支隊伍（勾不勾、隊友等級、誰在打）。頁面拿它判斷「練到一半換了隊伍」：
 * 換了就先把這段收掉、照原本的隊伍存，一段紀錄只會有一種隊伍。
 */
export function sameParty(a: SpeedParty, b: SpeedParty): boolean {
  const x = effectiveParty(a);
  const y = effectiveParty(b);
  if (!x || !y) return x === y;
  return x.hitter === y.hitter && x.others.length === y.others.length && x.others.every((level, i) => level === y.others[i]);
}

/**
 * 練到一半換了隊伍：先把這段收掉（closed，頁面照原本的隊伍存），一段紀錄只會有一種隊伍。
 * 自動模式等經驗再動才開新的一段；手動計時中馬上從現在開新的一段，計時不斷。隊伍算起來沒換、或沒在練回 null。
 */
export function splitOnPartyChange(t: Tracker, before: SpeedParty, next: SpeedParty, at: number): Step | null {
  if (!t.seg || sameParty(before, next)) return null;
  return cutSegment(t, at);
}

/**
 * 練到一半換了角色 ID（原本有填、改成別的或清掉）：先把這段收掉，頁面照原本的 ID 存，排行才不會掛錯名
 * （A 練完回頁面改填 B、登入 B，60 秒內做完的話自動模式那段還沒收）。原本沒填、現在補填：照舊算進這段。ID 沒變、沒在練回 null。
 */
export function splitOnIdChange(t: Tracker, before: string | null, next: string | null, at: number): Step | null {
  if (!t.seg || before === null || before === next) return null;
  return cutSegment(t, at);
}

/** 收掉進行中的這段：自動模式等經驗再動才開新的一段；手動計時中馬上從現在開新的一段，計時不斷 */
function cutSegment(t: Tracker, at: number): Step {
  const step = switchMode(t, t.mode, at);
  return t.mode === "manual" && t.manualOn ? { tracker: startManual(step.tracker, at), closed: step.closed } : step;
}

/** 練功計算用的隊伍人數：勾了組隊才算隊友 */
export function partySize(party: SpeedParty): number {
  return party.on ? 1 + party.others.length : 1;
}

/** 怪物卡的「組隊每隻」那行：第一個是你，其他寫等級；打怪的人後面標「打」，吸不到經驗的寫「吸不到」 */
export function partyKillLine(members: MemberExp[]): string {
  const parts = members.map((member, i) => {
    const who = i === 0 ? "你" : `Lv.${member.level}`;
    const value = member.effective ? `+${formatNumber(Math.round(member.total))}` : "吸不到";
    return `${who} ${value}${member.hitter ? "（打）" : ""}`;
  });
  return `組隊每隻：${parts.join("、")}`;
}

/** 大數字卡的回推那行；levels 是 [自己, ...隊友]。算不出來（backCalc 是 null）或沒有隊友就不出這行 */
export function backCalcLine(back: { kills: number; per10: number[] } | null, levels: number[]): string | null {
  if (!back || levels.length < 2) return null;
  const mates = levels.slice(1).map((level, i) => {
    const value = Math.round(back.per10[i + 1] ?? 0);
    const amount = value > 0 ? `約 ${formatNumber(value)}` : "吸不到";
    return i === 0 ? `Lv.${level} 隊友${value > 0 ? ` 10 分鐘${amount}` : amount}` : `Lv.${level} ${amount}`;
  });
  return `回推：全隊 10 分鐘約打 ${formatNumber(Math.round(back.kills))} 隻；${mates.join("、")}`;
}

/** 連續幾張「有狀態列、讀不到經驗」就把等級提示清掉（提示的等級錯了會一直讀不到） */
export const HINT_RESET_AFTER = 10;
export type HintState = { nullRun: number; cleared: boolean };

/**
 * 每張讀數之後，讀畫面的等級提示要不要換（hints 是 null＝不用動）：
 * - 讀到經驗：照 tracker 給（現在這級、下一級）。提示清掉過的話，要等 tracker 真的接受一張讀數才換回去，
 *   不然錯的等級又被送回去，又讀不到。
 * - 有狀態列但讀不到經驗：連續第 10 張送一次空的提示，讓讀畫面不靠等級自己猜。
 * - 沒有狀態列（不是遊戲畫面）：不算在連續裡。
 */
export function nextHints(
  state: HintState,
  reading: { bar: boolean; exp: boolean },
  tracker: { accepted: boolean; hints: number[] },
): { state: HintState; hints: number[] | null } {
  if (reading.exp) {
    if (state.cleared && !tracker.accepted) return { state: { nullRun: 0, cleared: true }, hints: null };
    return { state: { nullRun: 0, cleared: false }, hints: tracker.hints };
  }
  if (!reading.bar) return { state: { nullRun: 0, cleared: state.cleared }, hints: null };
  const nullRun = state.nullRun + 1;
  if (nullRun >= HINT_RESET_AFTER && !state.cleared) return { state: { nullRun, cleared: true }, hints: [] };
  return { state: { nullRun, cleared: state.cleared }, hints: null };
}

/** 讀到狀態列之後，小地圖的地圖名這麼久都沒認出長相，就請玩家從清單選（spec「還是不行讓玩家從清單選」） */
export const BLIND_PICK_MS = 5_000;
/** since：從哪一張讀數開始「讀到狀態列、小地圖標題還沒認出長相」；ask：已經超過 5 秒、要請玩家從清單選 */
export type BlindMap = { since: number | null; ask: boolean };
export const FRESH_BLIND: BlindMap = { since: null, ask: false };

/**
 * 每張讀數之後，「小地圖標題讀不到」的計時。titleKey 是 settleTitle 穩定下來的長相（null＝還沒有）。
 * 長相一認出來就歸零（回到正常流程）；還沒有的話，從第一張讀到狀態列的讀數起算，滿 5 秒 ask 變 true。
 * 中間有幾張沒讀到狀態列（一時被擋住）不重算。
 */
export function nextBlind(state: BlindMap, reading: { bar: boolean; titleKey: string | null }, at: number): BlindMap {
  if (reading.titleKey !== null) return FRESH_BLIND;
  const since = state.since ?? (reading.bar ? at : null);
  return { since, ask: since !== null && at - since >= BLIND_PICK_MS };
}

/**
 * 這張讀數算在哪張圖（餵給練功計算的 mapKey、mapId）：
 * - 小地圖標題認得出長相：照正常流程，key 是長相，mapId 是認出來的（或玩家點過、記在這台電腦的）。
 * - 標題讀不到、玩家從清單選過：key 用 pick:<地圖 id>，只在這次分享有效（沒有長相可以記，不存進這台電腦）。
 * - 都沒有：讀不到地圖。
 * 長相之後認出來了就換回正常流程（key 不同，自動模式會當成換圖收掉這段）。
 */
export function mapSource(title: { key: string | null; mapId: number | null }, picked: number | null): { key: string | null; mapId: number | null } {
  if (title.key !== null) return title;
  if (picked !== null) return { key: `pick:${picked}`, mapId: picked };
  return { key: null, mapId: null };
}

/**
 * 現在先當成哪張圖：認得準的（或玩家點過的）就是那張；認不準就先用最像的那張（候選第一個），
 * 頁面標「對嗎？」、結束存檔前再請玩家確認（2026-11-11 使用者：地圖名稱從來沒有自動認出來過）。
 */
export function likelyMap(guess: { mapId: number | null; confident?: boolean; choices: number[] } | null): number | null {
  if (!guess) return null;
  return guess.mapId ?? guess.choices[0] ?? null;
}

/** 存一筆送給 /api/speed/runs 的內容。組隊送其他隊員等級跟誰在打（伺服器自己算隊伍人數，不送 partySize） */
export function runBody(
  seg: Segment,
  where: { mapId: number | null; mapName: string | null },
  context: { charId: string | null; isPublic: boolean; party: SpeedParty; profileJob: number; clientVer: string },
): RunPayload {
  const { party } = context;
  return {
    mapId: where.mapId,
    mapName: where.mapName,
    level: seg.startLevel,
    job: seg.job ?? (context.profileJob >= 0 ? context.profileJob : null),
    charId: context.charId,
    isPublic: context.isPublic,
    partyLevels: party.on ? [...party.others] : [],
    partyHitter: party.on ? party.hitter : 0,
    mode: seg.mode,
    startedAt: new Date(seg.startedAt).toISOString(),
    durationSec: Math.round(durationMs(seg) / 1000),
    expGained: seg.gained,
    levelUps: seg.levelUps,
    deaths: seg.deaths,
    clientVer: context.clientVer,
  };
}

/** 存的結果：伺服器回的（含狀態碼），或沒送出去的原因（2026-10-20 起沒填角色 ID 也送，存成匿名） */
export type SaveOutcome =
  | { kind: "short" }
  | { kind: "network" }
  | { kind: "response"; status: number; ok: boolean; ranked?: boolean; error?: string };

/** 「上一段」後面那句：存了沒、進排行沒，沒進寫為什麼；沒填角色 ID 進了排行，寫明名字是匿名玩家 */
export function saveNote(outcome: SaveOutcome, run: { durationSec: number; mapId: number | null; charId: string | null }): string {
  if (outcome.kind === "short") return "不到 5 分鐘，沒存。";
  if (outcome.kind === "network") return "沒存到：網路不通，等一下再過來。";
  if (outcome.ok) {
    if (outcome.ranked) return run.charId ? "存好了，已列入這張圖的排行。" : "存好了，已列入這張圖的排行（沒填角色 ID，名字寫匿名玩家）。";
    if (run.durationSec < 600) return "存好了。不到 10 分鐘，不列排行。";
    if (run.mapId === null) return "存好了。認不出地圖，不列排行。";
    return "存好了。這張圖不列排行（不是練功地圖，或超過這張圖打得到的上限）。";
  }
  if (outcome.status === 503) return "排行還沒開，這段沒存到。";
  if (outcome.error?.includes("開始時間")) return "沒存到：電腦時間跟標準時間差太多，校正一下時間再試。";
  return `沒存到：${outcome.error ?? "等一下再過來"}。`;
}

/** 看不見的字元（控制字元、零寬空白、雙向控制）：伺服器也擋，這裡先講清楚 */
const INVISIBLE = /[\p{Cc}\p{Cf}]/u;

/**
 * 按分享時填的角色 ID（只用這次，不存在電腦裡）：空的＝不填（存成匿名）；有填要 2～12 個字（照字數算，跟伺服器一樣）。
 */
export function checkCharId(text: string): { ok: true; charId: string | null } | { ok: false; error: string } {
  const charId = text.trim();
  if (!charId) return { ok: true, charId: null };
  if (INVISIBLE.test(charId)) return { ok: false, error: "角色 ID 不能有看不見的字元。" };
  const length = Array.from(charId).length;
  return length >= 2 && length <= 12 ? { ok: true, charId } : { ok: false, error: "角色 ID 要 2～12 個字。" };
}

/** 加倍券：倍率跟其中幾分鐘有開（伺服器 rules.ts 的 Coupon） */
export type Coupon = { mult: number; minutes: number };

/** 這段最多有幾分鐘開加倍券（也是預設值＝整段）：跟伺服器一樣，用四捨五入到秒的時間、無條件進位成分鐘；最少 1 */
export function couponMinutes(seg: Segment): number {
  return Math.max(1, Math.ceil(Math.round(durationMs(seg) / 1000) / 60));
}

/**
 * 加倍券對話框打的字 → 要送的加倍券：沒勾＝沒開（null）；勾了倍率要 1.10～3.00（最多兩位小數，1.15、1.6 都可以），
 * 分鐘要 1～這段的分鐘數的整數。
 */
export function parseCoupon(on: boolean, multText: string, minutesText: string, maxMinutes: number): { ok: true; coupon: Coupon | null } | { ok: false; error: string } {
  if (!on) return { ok: true, coupon: null };
  const multRaw = multText.trim();
  const mult = /^\d(\.\d{1,2})?$/.test(multRaw) ? Number(multRaw) : Number.NaN;
  if (!(mult >= 1.1 && mult <= 3)) return { ok: false, error: "倍率要 1.10～3.00。" };
  const minutesRaw = minutesText.trim();
  const minutes = /^\d{1,4}$/.test(minutesRaw) ? Number(minutesRaw) : Number.NaN;
  if (!(minutes >= 1 && minutes <= maxMinutes)) return { ok: false, error: `有開的分鐘要 1～${maxMinutes}。` };
  return { ok: true, coupon: { mult, minutes } };
}

/** 補填加倍券之後「上一段」那行換成這句：ok 帶伺服器回推的 10 分鐘經驗；沒送到（網路不通）給 { ok: false } */
export function couponNote(result: { ok: boolean; expPer10?: number; error?: string }, coupon: Coupon | null): string {
  if (!result.ok) return `加倍券沒記到：${result.error ?? "網路不通，等一下再過來"}。`;
  if (!coupon) return "記成沒開加倍券。";
  return `加倍券記好了：扣掉加倍，實際 10 分鐘 ${formatNumber(result.expPer10 ?? 0)} 經驗。`;
}

/** 有開加倍券的紀錄旁邊那個標籤（v2.79）：「加倍 1.5 倍・8 分」；沒開是 null。數字本身是扣掉加倍的還原值 */
export function couponTag(mult: number | null, minutes: number | null): string | null {
  if (mult === null) return null;
  const times = `加倍 ${Number(mult.toFixed(2))} 倍`;
  return minutes === null ? times : `${times}・${minutes} 分`;
}
