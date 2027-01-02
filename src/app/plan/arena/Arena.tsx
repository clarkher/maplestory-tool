"use client";

/**
 * 練功場（v3.21）：填自己的裝備數值，在網頁操控角色打怪 60 秒看多痛、打死幾隻。
 * 傷害全走傷害計算機的 computeGroup；數值每個職業記一份在 ms-arena，不寫計算機的 ms-damage。
 * 設計：docs/superpowers/specs/2026-12-22-arena-design.md。
 */
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBaseData, useGuides } from "@/app/plan/damage/DamageCalculator";
import { readSessionText } from "@/app/plan/avatar/useSessionText";
import { jobParams, track, trackSettled } from "@/lib/analytics";
import { itemImage, skillImage } from "@/lib/asset-paths";
import { arenaConfig, arenaMobs, changeLevel, heroKey, monsterOf, NO_EXTRA, resultOf, setupOf, startState, type Extra } from "@/lib/arena/config";
import { arenaProfile, clampJobLevel, isArenaJob } from "@/lib/arena/jobs";
import { defaultKeys, keyLabel, readKeys, saveKeys, type Keys } from "@/lib/arena/keys";
import { armed, loadLook } from "@/lib/arena/look";
import { openingTitle } from "@/lib/arena/opening";
import type { Run } from "@/lib/arena/score";
import { parseShare, shareHash, type Shared } from "@/lib/arena/share";
import sprites from "@/lib/arena/sprites.gen.json";
import { createPlayer, type Effect, type Player as Audio } from "@/lib/arena/sound";
import { extraOf, readArena, readSound, rememberRun, saveArena, saveChoice, saveExtra, saveSound, type Mode } from "@/lib/arena/store";
import { SoundIcon } from "@/components/Icons";
import { ROUND_SECONDS, type Stats } from "@/lib/arena/world";
import { defaultOutfit, outfitQuery, parseOutfit, type Outfit } from "@/lib/avatar/outfit";
import { randomOutfit } from "@/lib/avatar/random";
import { characterUrl } from "@/lib/avatar/render";
import type { AvatarData } from "@/lib/avatar/types";
import { localStore, recallJob } from "@/lib/damage-store";
import { accuracyText } from "@/app/plan/damage/parts";
import { levelNoticeText, withLeafWeapons, type CalcData, type CalcState } from "@/lib/damage-view";
import { loadAvatar } from "@/lib/data";
import { jobOption } from "@/lib/jobs";
import { useStoredProfile } from "@/lib/profile";
import type { Fx, Sheet } from "./draw";
import { Ask, Opening, OpeningCard } from "./Opening";
import { GearTab, hitText, KeysTab, LookTab, MobTab, Panel, type LookKind, type Tab } from "./Panel";
import { ResultCard, type Outcome } from "./ResultCard";
import { Hud, Stage, type Phase } from "./Stage";

type HeroInfo = { src: string; w: number; h: number; ax: number; ay: number; acts: Record<string, [number, number]> };
const HEROES = sprites.heroes as unknown as Record<string, HeroInfo>;
const MOBS = sprites.mobs as unknown as Record<string, HeroInfo & { top: number }>;
const HERO_KEYS = Object.keys(HEROES);
const LOOK_KEY = "ms-arena-look";
const MINE_KEY = "ms-arena-mine";

/** 存著的造型（kind.網址參數）；存不進去、讀不到都當預設 */
function readLook(): { kind: LookKind; query: string } {
  try {
    const [kind, ...rest] = (localStorage.getItem(LOOK_KEY) ?? "").split("|");
    if (kind === "mine" || kind === "random") return { kind, query: rest.join("|") };
  } catch {
    // 不讓讀就用預設
  }
  return { kind: "default", query: "" };
}
function readMine(): string | null {
  try {
    return localStorage.getItem(MINE_KEY);
  } catch {
    return null;
  }
}
const saveLook = (kind: LookKind, query: string) => saveText(LOOK_KEY, `${kind}|${query}`);
function saveText(key: string, text: string): void {
  try {
    localStorage.setItem(key, text);
  } catch {
    // 這次有效就好
  }
}

const ammoName = (base: Pick<CalcData, "gear">, state: CalcState) => base.gear.ammo?.find(entry => entry.id === state.groups[0].ammoId)?.n ?? null;
/** 朋友連結處理完就從網址拿掉，重新整理才不會又問一次 */
const clearHash = () => window.history.replaceState(null, "", window.location.pathname + window.location.search);

export function Arena() {
  const { base, failed } = useBaseData();
  const { profile, loaded } = useStoredProfile();
  const search = useSearchParams();
  if (failed) return <Frame><p role="alert" className="text-[15px] font-bold text-[#2a1b12]">資料讀取失敗，重新整理一次試試</p></Frame>;
  // 本機存的東西要等瀏覽器接手才讀得到；資料也還在路上
  if (!loaded || !base) return <ArenaLoading />;
  return <Game base={base} start={arenaProfile(profile)} search={search.toString()} />;
}

/** 只有一句話要講（讀取失敗、這個職業拿不了這把武器）：開場卡片先收起來，不要蓋住這句 */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[calc(100svh-var(--header-h))] min-h-[240px] items-center justify-center bg-[#8fd0f5]">
      <Opening>{null}</Opening>
      {children}
    </div>
  );
}
/**
 * 資料還在路上的畫面（伺服器畫的也是這個）：分數列跟右上角的按鈕先到位、還不能按；
 * 開場卡片在外面的 OpeningSpot（字已經寫在 html 裡），「準備中」寫在卡片的按鈕上。
 */
export function ArenaLoading({ status = "練功場準備中…" }: { status?: string }) {
  return (
    <div className="relative h-[calc(100svh-var(--header-h))] min-h-[240px] w-full overflow-clip bg-[#8fd0f5]">
      <p role="status" className="sr-only">{status}</p>
      <Hud left={ROUND_SECONDS} damage={0} kills={0} exp={0} />
      <div className="absolute right-3 top-3 flex gap-2 sm:right-4 sm:top-4">
        {/* 聲音開還是關存在本機：存過東西的人先不畫圖示（data-first），等讀到了再畫 */}
        <button type="button" disabled aria-label="聲音" className="flex w-11 items-center justify-center rounded-lg hud"><span data-first className="flex"><SoundIcon on size={20} /></span></button>
        <button type="button" disabled className="rounded-lg hud px-3.5 py-3 text-[14px] font-black sm:px-4">
          換裝備<span className="hidden sm:inline">、造型、怪</span>
        </button>
      </div>
    </div>
  );
}

function Game({ base, start, search }: { base: Omit<CalcData, "guides">; start: ReturnType<typeof arenaProfile>; search: string }) {
  const [saved] = useState(() => readArena(localStore()));
  // 攻略文連過來帶 ?job=&level=：先用那個職業跟等級
  const [link] = useState(() => {
    const params = new URLSearchParams(search);
    const code = Number(params.get("job"));
    return isArenaJob(code) && jobOption(code) ? { job: code, level: clampJobLevel(code, Number(params.get("level"))) } : null;
  });
  // 這個職業存過別的等級：先照連結的等級打，不寫進存檔（免得衝卷、能力值被預設蓋掉）
  const trial = !!link && !!saved.jobs[link.job] && saved.jobs[link.job].groups[0].level !== link.level;
  const [job, setJob] = useState(link?.job ?? saved.job ?? start.job);
  const [level, setLevel] = useState(link?.level ?? start.level);
  const [edits, setEdits] = useState(() => (trial ? Object.fromEntries(Object.entries(saved.jobs).filter(([key]) => key !== String(link!.job))) : saved.jobs));
  // 命中、第二招；攻略連結是別的等級時命中不一樣，先不帶
  const [extras, setExtras] = useState(() => (trial ? { ...saved.extras, [link!.job]: extraOf({}, 0) } : saved.extras));
  const extra = extraOf(extras, job);
  const [mode, setMode] = useState<Mode>(saved.mode);
  const [keys, setKeys] = useState<Keys>(defaultKeys);
  const [note, setNote] = useState(trial ? `先照攻略的 ${link!.level} 等打，不會蓋掉你存的` : saved.job === null && !link ? start.note : null);
  // 朋友傳來的連結：先問要不要用他的數值，不直接蓋掉自己的
  const [invite, setInvite] = useState<Shared | null>(() => parseShare(window.location.hash));
  const [friend, setFriend] = useState<Shared | null>(null);
  /** 現在的數值不是自己存的：朋友的，或攻略連結帶的等級 */
  const [borrowed, setBorrowed] = useState<"friend" | "link" | null>(trial ? "link" : null);

  const [phase, setPhase] = useState<Phase>("ready");
  const [round, setRound] = useState(0);
  const [tab, setTab] = useState<Tab | null>(null);
  const [before, setBefore] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const audio = useRef<Audio | null>(null);
  const [sound, setSound] = useState(() => readSound(localStore()));
  const loud = useRef(sound);
  const play = useCallback((effect: Effect) => {
    if (loud.current) audio.current?.play(effect);
  }, []);
  useEffect(() => () => audio.current?.close(), []);
  const wake = useCallback(() => audio.current?.wake(), []);
  const toggleSound = () => {
    const next = !sound;
    loud.current = next;
    setSound(next);
    saveSound(localStore(), next);
    (audio.current ??= createPlayer()).wake();
    (document.activeElement as HTMLElement | null)?.blur();
  };

  useEffect(() => setKeys(readKeys()), []);
  // 同一個分頁再貼一次朋友的連結：網址只有 # 後面變，頁面不會重開
  useEffect(() => {
    const again = () => {
      const shared = parseShare(window.location.hash);
      if (!shared) return;
      setInvite(shared);
      setTab(null);
      setOutcome(null);
      setPhase("ready");
    };
    window.addEventListener("hashchange", again);
    return () => window.removeEventListener("hashchange", again);
  }, []);

  const guides = useGuides(job);
  const data: CalcData | null = useMemo(() => (guides ? withLeafWeapons({ ...base, guides }) : null), [base, guides]);
  const state: CalcState | null = useMemo(
    () => (data ? startState(data, job, level, edits[job] ?? null, borrowed || link?.job === job ? null : recallJob(localStore(), job)) : null),
    [data, job, level, edits, borrowed, link],
  );
  const result = useMemo(() => (data && state ? resultOf(data, state) : null), [data, state]);
  const made = useMemo(() => (data && state ? arenaConfig(data, state, extra) : null), [data, state, extra]);
  // 換職業要等那個職業的攻略：這段時間畫面留著上一套，不要整片變空白
  const [kept, setKept] = useState<{ data: CalcData; state: CalcState; extra: Extra; cfg: Exclude<typeof made, null | { reason: string }> } | null>(null);
  if (data && state && made && !("reason" in made) && kept?.cfg !== made) setKept({ data, state, extra, cfg: made });
  const reason = made && "reason" in made ? made.reason : null;
  // 換職業、用朋友的數值時資料還在路上：畫面留著上一套，但先不能開打（不然打的是上一套）
  const waiting = !made;

  const store = useCallback(
    (next: CalcState, nextMode: Mode) => {
      setEdits(old => ({ ...old, [next.shared.job]: next }));
      // 借朋友的數值時不存，免得蓋掉自己設好的
      if (!borrowed) saveArena(localStore(), next, nextMode);
      setPhase("ready");
      setOutcome(null);
      trackSettled("arena-gear", "arena_gear", { ...jobParams(next.shared.job, next.groups[0].level), monster: base.monsters.find(monster => monster.id === next.shared.monsterId)?.n });
    },
    [borrowed, base.monsters],
  );

  const storeExtra = (next: Extra) => {
    // 數值一起記：只記命中的話，下次攻略連結會以為這個職業沒設過
    if (state) store(state, mode);
    setExtras(old => ({ ...old, [job]: next }));
    if (!borrowed) saveExtra(localStore(), job, next);
    setPhase("ready");
    setOutcome(null);
  };

  const open = (next: Tab) => {
    setBefore(result ? hitText(result) : null);
    setOutcome(null);
    if (phase === "done") setPhase("ready");
    setTab(next);
  };
  const lookKind = useRef<LookKind>("default");
  const begin = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo({ top: 0, behavior: "instant" });
    (audio.current ??= createPlayer()).wake();
    setTab(null);
    setOutcome(null);
    setInvite(null);
    setRound(value => value + 1);
    setPhase("run");
    if (state) track("arena_start", { ...jobParams(state.shared.job, state.groups[0].level), skill: state.shared.skillId, monster: String(state.shared.monsterId), look: lookKind.current });
  }, [state]);

  const weapon = kept?.data.gear.weapons.find(entry => entry.id === kept.state.groups[0].weaponId);
  const weaponType = weapon?.s ?? "";
  const shownJob = kept?.state.shared.job ?? job;
  const hero = HEROES[heroKey(shownJob, weaponType, HERO_KEYS)];
  const mob = MOBS[kept?.state.shared.monsterId ?? 210100];
  const monster = kept ? monsterOf(kept.data, kept.state) : null;
  const skill = kept?.data.skills.get(kept.state.shared.skillId);
  const fxOf = (attack: { around: boolean; ranged: boolean } | null | undefined): Fx => (!attack ? "slash" : attack.around ? "ring" : !attack.ranged ? "slash" : weaponType === "拳套" ? "star" : weaponType === "弓" || weaponType === "弩" ? "arrow" : "magic");
  const fx = fxOf(kept?.cfg);
  const fx2 = fxOf(kept?.cfg.alt);
  const second = kept?.cfg.alt ? kept.extra.alt ?? 0 : 0;
  const title = kept ? openingTitle(kept.data, kept.state) : "";

  const look = useLook(search, shownJob, weaponType, weapon?.id ?? null, tab === "look");
  useEffect(() => {
    lookKind.current = look.kind;
  }, [look.kind]);

  const done = useCallback(
    (stats: Stats, shot: string | null) => {
      if (!kept || !monster) return;
      const [group] = kept.state.groups;
      const run: Run = { job: kept.state.shared.job, level: group.level, monsterId: monster.id, weaponId: group.weaponId, power: group.weaponAtk, damage: stats.damage, kills: stats.kills, exp: stats.exp, best: stats.best, landed: stats.landed, missed: stats.missed, streak: stats.streak, skillId: kept.state.shared.skillId, setup: setupOf(kept.state, kept.extra, id => (id === 0 ? "普通攻擊" : kept.data.skills.get(id)?.n ?? ""), ammoName(base, kept.state)) };
      const gear = (entry: Run) => {
        const name = kept.data.gear.weapons.find(one => one.id === entry.weaponId)?.n ?? "";
        const move = entry.skillId === undefined ? "" : `・${kept.data.skills.get(entry.skillId)?.n ?? "普通攻擊"}`;
        return `${name}${entry.power === null ? "" : `，攻擊 ${entry.power}`}${move}`;
      };
      const memory = rememberRun(localStore(), run, !borrowed);
      const bestWeapon = kept.data.gear.weapons.find(entry => entry.id === memory.best.weaponId)?.n;
      const versus = result?.ok ? result.vs : null;
      setOutcome({ run, ...memory, gear, shot, title, mob: monster.n, bestWith: bestWeapon ? `（${bestWeapon}${memory.best.power === null ? "" : `，攻擊 ${memory.best.power}`}）` : "", accuracy: versus ? `${kept.extra.accuracy ? "" : "這場每下都算打中；"}${accuracyText(versus.accuracy, versus.accuracyKind)}` : "", href: `${window.location.origin}/plan/arena${shareHash(kept.state, run, kept.extra)}` });
      setPhase("done");
      track("arena_finish", { ...jobParams(run.job, run.level), monster: monster.n, kills: run.kills, damage: run.damage });
    },
    [kept, monster, title, result, borrowed, base],
  );

  const acceptInvite = (shared: Shared) => {
    setBorrowed("friend");
    clearHash();
    setFriend(shared);
    setEdits(old => ({ ...old, [shared.run.job]: shared.state }));
    setExtras(old => ({ ...old, [shared.run.job]: shared.extra }));
    setLevel(shared.run.level);
    setJob(shared.run.job);
    setInvite(null);
    setNote("現在用的是朋友的數值，不會蓋掉你存的");
  };
  const returnMine = () => {
    setBorrowed(null);
    const mine = readArena(localStore());
    setEdits(mine.jobs);
    setExtras(mine.extras);
    if (borrowed === "friend") setJob(mine.job ?? start.job);
    setLevel(start.level);
    setNote(null);
    setPhase("ready");
    setOutcome(null);
  };
  // 連結被改壞（那個職業拿不了那把武器）：換回自己的，不要寫「朋友的數值」實際打自己的
  if (borrowed === "friend" && reason) {
    returnMine();
    setNote("朋友的連結有問題，先用你自己的");
  }
  const keepMine = (shared: Shared) => {
    clearHash();
    setFriend(shared);
    setInvite(null);
    if (borrowed) {
      // 正在用別人的數值：先真的換回自己的，再換成朋友打的那隻怪
      const latest = readArena(localStore());
      const mine = latest.jobs;
      const own = borrowed === "friend" ? latest.job ?? start.job : job;
      returnMine();
      const entry = mine[own];
      if (entry && arenaMobs(base.monsters, entry.shared.skillId).some(one => one.id === shared.run.monsterId)) setEdits({ ...mine, [own]: { ...entry, shared: { ...entry.shared, monsterId: shared.run.monsterId } } });
      return;
    }
    // 同一種怪才比得起來：換成朋友打的那隻
    if (data && state && state.shared.monsterId !== shared.run.monsterId && arenaMobs(data.monsters, state.shared.skillId).some(entry => entry.id === shared.run.monsterId)) store({ ...state, shared: { ...state.shared, monsterId: shared.run.monsterId } }, mode);
  };
  /** 換職業：下次打開還在這個職業；借來的數值到此為止，之後改的照常存 */
  const pickJob = (next: number) => {
    const now = state?.groups[0].level ?? level;
    const own = borrowed ? readArena(localStore()).jobs : edits;
    if (borrowed) {
      setEdits(own);
      setExtras(readArena(localStore()).extras);
    }
    setBorrowed(null);
    setLevel(now);
    setJob(next);
    setNote(own[next] ? null : levelNoticeText(next, now));
    setPhase("ready");
    setOutcome(null);
    setBefore(null);
    saveChoice(localStore(), { job: next });
  };
  const compare: Run | null = friend && outcome && friend.run.monsterId === outcome.run.monsterId ? { ...friend.run, setup: friend.run.job === outcome.run.job ? setupOf(friend.state, friend.extra, id => (id === 0 ? "普通攻擊" : base.skills.get(id)?.n ?? ""), ammoName(base, friend.state)) : undefined } : null;
  const hints: Array<[string, string]> = [[`${keyLabel(keys.left[0])} ${keyLabel(keys.right[0])}`, "走"], [keyLabel(keys.jump[0]), "跳"], [keyLabel(keys.attack[0]), "攻擊"], ...(kept?.cfg.alt ? [[keyLabel(keys.attack2[0]), "第二招"] as [string, string]] : []), [keyLabel(keys.up[0]), "爬繩子"], [`${keyLabel(keys.down[0])}＋${keyLabel(keys.jump[0])}`, "下平台"]];
  if (!kept) return reason ? <Frame><p role="status" className="px-6 text-center text-[15px] font-bold text-[#2a1b12]">{reason}</p></Frame> : <ArenaLoading status="整理武器跟技能中…" />;

  return (
    <Stage cfg={kept.cfg} hero={hero} look={look.sheet} mob={mob} ammoSrc={(fx === "star" || fx2 === "star") && kept.state.groups[0].ammoId ? itemImage(kept.state.groups[0].ammoId) : null} fx={fx} fx2={fx2} skill={kept.state.shared.skillId} skill2={second} play={play} wake={wake} keys={keys} phase={phase} round={round} paused={tab !== null} cover={tab !== null} onDone={done}>
      {tab === null && phase !== "done" ? (
        <div className="absolute right-3 top-3 flex gap-2 sm:right-4 sm:top-4">
          <button type="button" aria-pressed={sound} aria-label="聲音" title={sound ? "關聲音" : "開聲音"} onClick={toggleSound} className="flex w-11 items-center justify-center rounded-lg hud hover:brightness-125"><SoundIcon on={sound} size={20} /></button>
          <button type="button" onClick={() => open("gear")} className="rounded-lg hud px-3.5 py-3 text-[14px] font-black hover:brightness-125 sm:px-4">
            換裝備<span className="hidden sm:inline">、造型、怪</span>
          </button>
        </div>
      ) : null}
      {tab === null && phase !== "done" ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 hidden justify-center md:pointer-fine:flex">
          <div className="flex items-center gap-3 rounded-lg hud px-4 py-2.5 lg:gap-5 lg:px-5">
            <p className="text-[13px] font-bold leading-snug"><span className="block text-[11px] opacity-85">{jobOption(shownJob)?.name} {kept.state.groups[0].level} 等</span>{weapon?.n}</p>
            <p className="flex items-center gap-2 text-[13px] font-bold leading-snug">
              {skill ? <img src={skillImage(skill.id)} alt="" width={32} height={32} /> : null}
              <span><span className="block text-[11px] opacity-85">{skill?.n ?? "普通攻擊"}</span>每下 {result ? hitText(result) : ""}</span>
            </p>
            {hints.map(([key, name]) => (
              <span key={name} className={`${name === "爬繩子" ? "hidden lg:flex" : "flex"} items-center gap-1.5 whitespace-nowrap text-[13px] font-bold`}><kbd className="rounded border border-white/40 bg-white/15 px-1.5 py-0.5 text-[12px] font-black">{key}</kbd>{name}</span>
            ))}
          </div>
        </div>
      ) : null}
      {/* 開場卡片畫在外面的 OpeningSpot（html 裡先有字的那個位置），這裡只送內容過去 */}
      <Opening>
        {phase === "ready" && tab === null ? (
          <OpeningCard>
            {invite ? (
              <>
                <p className="text-[19px] font-black leading-snug">朋友 60 秒打死 {invite.run.kills} 隻{base.monsters.find(entry => entry.id === invite.run.monsterId)?.n}</p>
                <p className="mt-0.5 text-[13px] font-bold ink-soft">{jobOption(invite.run.job)?.name} {invite.run.level} 等，最痛一下 {invite.run.best.toLocaleString()}</p>
                <button type="button" onClick={() => acceptInvite(invite)} className="mt-3 w-full rounded-md bg-[color:var(--maple)] py-3 text-[16px] font-black text-[color:var(--on-accent)]">用他的數值打打看</button>
                <button type="button" onClick={() => keepMine(invite)} className="mt-2 w-full rounded-md border border-[color:var(--paper-edge)] py-2.5 text-[15px] font-bold">用我自己的</button>
              </>
            ) : (
              <Ask monster={monster?.n} sub={waiting ? `${jobOption(job)?.name ?? ""} ${level} 等` : title} note={note} label={waiting ? "換數值中…" : "開始打"} off={waiting || !!reason} onStart={begin} onGear={() => open("gear")}>
                {borrowed ? <button type="button" onClick={returnMine} className="mt-2 w-full py-1 text-[14px] font-bold text-[color:var(--sky)]">換回我自己的數值</button> : null}
              </Ask>
            )}
          </OpeningCard>
        ) : null}
      </Opening>
      {tab ? (
        <Panel tab={tab} onTab={setTab} onClose={() => { wake(); setTab(null); }} onStart={begin} waiting={waiting} playing={phase === "run"}>
          {tab === "gear" ? (
            <GearTab
              data={data} job={job} state={state} result={result} extra={extra} onExtra={storeExtra} before={before} mode={mode} pending={!data} note={note ?? reason}
              onMode={next => { setMode(next); saveChoice(localStore(), { mode: next }); }}
              onJob={pickJob}
              onLevel={next => { if (data && state) { store(changeLevel(data, state, next), mode); if (extra.accuracy) setNote(`換等級了，命中還是你填的 ${extra.accuracy}，記得照新的改`); } }}
              onState={next => store(next, mode)}
              onReset={() => { if (data && state) { storeExtra(NO_EXTRA); store(startState(data, job, state.groups[0].level, null, null), mode); setNote(null); } }}
            />
          ) : tab === "look" ? (
            <LookTab kind={look.kind} thumbs={{ ...look.thumbs, default: `/arena/thumb-${heroKey(shownJob, weaponType, HERO_KEYS).split("-")[0]}.webp` }} status={look.status} editHref={look.editHref} onPick={look.pick} />
          ) : tab === "mob" ? <MobTab data={data} state={state} extra={extra} onState={next => store(next, mode)} /> : (
            <KeysTab keys={keys} onKeys={next => { setKeys(next); saveKeys(next); }} />
          )}
        </Panel>
      ) : null}
      {phase === "done" && outcome ? <ResultCard outcome={outcome} friend={compare} expToNext={base.expToNext} onAgain={begin} onGear={() => open("gear")} onShared={method => track("arena_share", { method, ...jobParams(outcome.run.job, outcome.run.level) })} /> : null}
    </Stage>
  );
}

/** 外觀：選哪一種、那套的圖載到沒。先用預設造型開打，紙娃娃 11 格全到才換上去 */
function useLook(search: string, job: number, type: string, weaponId: number | null, wanted: boolean) {
  const [choice, setChoice] = useState<{ kind: LookKind; query: string; tries?: number }>(() => {
    const params = new URLSearchParams(search);
    // 紙娃娃頁按「穿這套去打怪」過來（?look=1&…）
    if (!params.has("look")) return readLook();
    params.delete("look");
    return { kind: "mine", query: params.toString() };
  });
  // 自己配的那套另外記一份：改選預設或隨機以後，隔天還選得回來
  const [mine] = useState(() => (choice.kind === "mine" ? choice.query : readSessionText("avatar:last") ?? readMine()));
  useEffect(() => {
    if (mine) saveText(MINE_KEY, mine);
    // 讀完就從網址拿掉，重新整理才不會蓋掉後來選的造型
    if (new URLSearchParams(window.location.search).has("look")) window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }, [mine]);
  const [data, setData] = useState<AvatarData | null>(null);
  const [ready, setReady] = useState<{ key: string; sheet: Sheet | null } | null>(null);
  const [noData, setNoData] = useState(false);
  const needed = choice.kind !== "default" || wanted;
  useEffect(() => {
    if (!needed || data) return;
    let cancelled = false;
    loadAvatar().then(value => !cancelled && setData(value), () => !cancelled && setNoData(true));
    return () => {
      cancelled = true;
    };
  }, [needed, data, choice.tries]);
  useEffect(() => saveLook(choice.kind, choice.query), [choice]);

  const dress = useCallback((query: string): Outfit | null => (data ? armed(parseOutfit(new URLSearchParams(query), data), data, weaponId, type) : null), [data, weaponId, type]);
  const key = choice.kind === "default" || !type ? "" : `${choice.query}|${type}|${weaponId}`;
  const cache = useRef(new Map<string, Sheet>());
  useEffect(() => {
    const outfit = key ? dress(choice.query) : null;
    if (!outfit || !data) return;
    let cancelled = false;
    const found = cache.current.get(key);
    (found ? Promise.resolve(found) : loadLook(outfit, data, type)).then(
      sheet => {
        cache.current.set(key, sheet);
        if (!cancelled) setReady({ key, sheet });
      },
      () => {
        if (!cancelled) setReady({ key, sheet: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, choice.query, choice.tries, dress, data, type]);

  const thumb = (query: string | null) => {
    const outfit = query === null ? null : dress(query);
    return outfit && data ? characterUrl(outfit, data, { frame: 0, resize: 1, mode: 2 }) : null;
  };
  const gender = job >= 200 && job < 300 ? 1 : 0;
  return {
    kind: choice.kind,
    // 換武器時新的一套還沒到：先用預設造型，免得拿著舊武器
    sheet: key && ready?.key === key ? ready.sheet : null,
    status: !key ? ("idle" as const) : noData && !data ? ("failed" as const) : ready?.key !== key ? ("loading" as const) : ready.sheet ? ("idle" as const) : ("failed" as const),
    thumbs: { mine: thumb(mine), random: choice.kind === "random" ? thumb(choice.query) : null },
    editHref: `/plan/avatar${choice.kind !== "default" && choice.query ? `?${choice.query}` : ""}`,
    pick: (kind: LookKind) => {
      // 再按一次＝重載
      setNoData(false);
      setReady(old => (old?.sheet ? old : null));
      if (kind === "random") {
        if (data) setChoice({ kind, query: outfitQuery(randomOutfit(data, defaultOutfit(gender))) });
      } else setChoice(old => ({ kind, query: kind === "mine" ? mine ?? "" : "", tries: (old.tries ?? 0) + 1 }));
    },
  };
}
