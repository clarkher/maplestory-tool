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
import { arenaConfig, changeLevel, heroKey, monsterOf, resultOf, startState } from "@/lib/arena/config";
import { arenaProfile, clampJobLevel, isArenaJob } from "@/lib/arena/jobs";
import { DEFAULT_KEYS, keyLabel, readKeys, saveKeys, type Keys } from "@/lib/arena/keys";
import { armed, loadLook } from "@/lib/arena/look";
import type { Run } from "@/lib/arena/score";
import { parseShare, shareHash, type Shared } from "@/lib/arena/share";
import sprites from "@/lib/arena/sprites.gen.json";
import { readArena, rememberRun, saveArena, type Mode } from "@/lib/arena/store";
import type { Stats } from "@/lib/arena/world";
import { defaultOutfit, outfitQuery, parseOutfit, type Outfit } from "@/lib/avatar/outfit";
import { randomOutfit } from "@/lib/avatar/random";
import { characterUrl } from "@/lib/avatar/render";
import type { AvatarData } from "@/lib/avatar/types";
import { localStore, recallJob } from "@/lib/damage-store";
import { withLeafWeapons, type CalcData, type CalcState } from "@/lib/damage-view";
import { loadAvatar } from "@/lib/data";
import { jobOption } from "@/lib/jobs";
import { useStoredProfile } from "@/lib/profile";
import type { Fx, Sheet } from "./draw";
import { GearTab, hitText, KeysTab, LookTab, MobTab, Panel, type LookKind, type Tab } from "./Panel";
import { ResultCard, type Outcome } from "./ResultCard";
import { Stage, type Phase } from "./Stage";

type HeroInfo = { src: string; w: number; h: number; ax: number; ay: number; acts: Record<string, [number, number]> };
const HEROES = sprites.heroes as unknown as Record<string, HeroInfo>;
const MOBS = sprites.mobs as unknown as Record<string, HeroInfo & { top: number }>;
const HERO_KEYS = Object.keys(HEROES);
const LOOK_KEY = "ms-arena-look";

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
function saveLook(kind: LookKind, query: string): void {
  try {
    localStorage.setItem(LOOK_KEY, `${kind}|${query}`);
  } catch {
    // 這次有效就好
  }
}

export function Arena() {
  const { base, failed } = useBaseData();
  const { profile, loaded } = useStoredProfile();
  const search = useSearchParams();
  // 本機存的東西要等瀏覽器接手才讀得到：伺服器那一格先畫預設角色的場景
  if (failed) return <Frame><p role="alert" className="text-[15px] font-bold text-[#2a1b12]">資料讀取失敗，重新整理一次試試</p></Frame>;
  if (!loaded || !base) return <Frame><p role="status" className="text-[15px] font-bold text-[#2a1b12]">練功場準備中…</p></Frame>;
  return <Game base={base} start={arenaProfile(profile)} search={search.toString()} />;
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="flex h-[calc(100svh-var(--header-h))] min-h-[320px] items-center justify-center bg-[#8fd0f5]">{children}</div>;
}
export function ArenaLoading() {
  return <Frame><p role="status" className="text-[15px] font-bold text-[#2a1b12]">練功場準備中…</p></Frame>;
}

function Game({ base, start, search }: { base: Omit<CalcData, "guides">; start: ReturnType<typeof arenaProfile>; search: string }) {
  const [saved] = useState(() => readArena(localStore()));
  // 攻略文連過來帶 ?job=&level=：先用那個職業跟等級
  const [link] = useState(() => {
    const params = new URLSearchParams(search);
    const code = Number(params.get("job"));
    return isArenaJob(code) && jobOption(code) ? { job: code, level: clampJobLevel(code, Number(params.get("level"))) } : null;
  });
  const [job, setJob] = useState(link?.job ?? saved.job ?? start.job);
  const [level, setLevel] = useState(link?.level ?? start.level);
  const [edits, setEdits] = useState(() => (link && saved.jobs[link.job]?.groups[0].level !== link.level ? Object.fromEntries(Object.entries(saved.jobs).filter(([key]) => key !== String(link.job))) : saved.jobs));
  const [mode, setMode] = useState<Mode>(saved.mode);
  const [keys, setKeys] = useState<Keys>(DEFAULT_KEYS);
  const [note, setNote] = useState(saved.job === null && !link ? start.note : null);
  // 朋友傳來的連結：先問要不要用他的數值，不直接蓋掉自己的
  const [invite, setInvite] = useState<Shared | null>(() => parseShare(window.location.hash));
  const [friend, setFriend] = useState<Shared | null>(null);
  const [borrowed, setBorrowed] = useState(false);

  const [phase, setPhase] = useState<Phase>("ready");
  const [round, setRound] = useState(0);
  const [tab, setTab] = useState<Tab | null>(null);
  const [before, setBefore] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => setKeys(readKeys()), []);

  const guides = useGuides(job);
  const data: CalcData | null = useMemo(() => (guides ? withLeafWeapons({ ...base, guides }) : null), [base, guides]);
  const state: CalcState | null = useMemo(
    () => (data ? startState(data, job, level, edits[job] ?? null, borrowed || link?.job === job ? null : recallJob(localStore(), job)) : null),
    [data, job, level, edits, borrowed, link],
  );
  const result = useMemo(() => (data && state ? resultOf(data, state) : null), [data, state]);
  const made = useMemo(() => (data && state ? arenaConfig(data, state) : null), [data, state]);
  // 換職業要等那個職業的攻略：這段時間畫面留著上一套，不要整片變空白
  const [kept, setKept] = useState<{ data: CalcData; state: CalcState; cfg: Exclude<typeof made, null | { reason: string }> } | null>(null);
  if (data && state && made && !("reason" in made) && kept?.cfg !== made) setKept({ data, state, cfg: made });
  const reason = made && "reason" in made ? made.reason : null;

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

  const open = (next: Tab) => {
    setBefore(result ? hitText(result) : null);
    setOutcome(null);
    if (phase === "done") setPhase("ready");
    setTab(next);
  };
  const begin = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo({ top: 0, behavior: "instant" });
    setTab(null);
    setOutcome(null);
    setInvite(null);
    setRound(value => value + 1);
    setPhase("run");
    if (state) track("arena_start", { ...jobParams(state.shared.job, state.groups[0].level), skill: state.shared.skillId, monster: String(state.shared.monsterId) });
  }, [state]);

  const weapon = kept?.data.gear.weapons.find(entry => entry.id === kept.state.groups[0].weaponId);
  const weaponType = weapon?.s ?? "";
  const shownJob = kept?.state.shared.job ?? job;
  const hero = HEROES[heroKey(shownJob, weaponType, HERO_KEYS)];
  const mob = MOBS[kept?.state.shared.monsterId ?? 210100];
  const monster = kept ? monsterOf(kept.data, kept.state) : null;
  const skill = kept?.data.skills.get(kept.state.shared.skillId);
  const fx: Fx = !kept ? "slash" : kept.cfg.around ? "ring" : !kept.cfg.ranged ? "slash" : weaponType === "拳套" ? "star" : weaponType === "弓" || weaponType === "弩" ? "arrow" : "magic";
  const title = kept ? `${jobOption(shownJob)?.name ?? ""} ${kept.state.groups[0].level} 等・${weapon?.n ?? ""}・${skill?.n ?? "普通攻擊"}` : "";

  const look = useLook(search, shownJob, weaponType, weapon?.id ?? null, tab === "look");

  const done = useCallback(
    (stats: Stats, shot: string | null) => {
      if (!kept || !monster) return;
      const [group] = kept.state.groups;
      const run: Run = { job: kept.state.shared.job, level: group.level, monsterId: monster.id, weaponId: group.weaponId, power: group.weaponAtk, damage: stats.damage, kills: stats.kills, exp: stats.exp, best: stats.best, landed: stats.landed };
      const memory = rememberRun(localStore(), run);
      setOutcome({ run, ...memory, shot, title, mob: monster.n, href: `${window.location.origin}/plan/arena${shareHash(kept.state, run)}` });
      setPhase("done");
      track("arena_finish", { ...jobParams(run.job, run.level), monster: monster.n, kills: run.kills, damage: run.damage });
    },
    [kept, monster, title],
  );

  const acceptInvite = (shared: Shared) => {
    setBorrowed(true);
    setFriend(shared);
    setEdits(old => ({ ...old, [shared.run.job]: shared.state }));
    setLevel(shared.run.level);
    setJob(shared.run.job);
    setInvite(null);
    setNote("現在用的是朋友的數值，不會蓋掉你存的");
  };
  const returnMine = () => {
    setBorrowed(false);
    const mine = readArena(localStore());
    setEdits(mine.jobs);
    setJob(mine.job ?? start.job);
    setLevel(start.level);
    setNote(null);
    setPhase("ready");
    setOutcome(null);
  };
  const compare = friend && outcome && friend.run.monsterId === outcome.run.monsterId ? friend.run : null;
  const hints: Array<[string, string]> = [[`${keyLabel(keys.left[0])} ${keyLabel(keys.right[0])}`, "走"], [keyLabel(keys.jump[0]), "跳"], [keyLabel(keys.attack[0]), "攻擊"], [`${keyLabel(keys.down[0])}＋${keyLabel(keys.jump[0])}`, "下平台"]];
  if (!kept) return <Frame><p role="status" className="px-6 text-center text-[15px] font-bold text-[#2a1b12]">{reason ?? "整理武器跟技能中…"}</p></Frame>;

  return (
    <Stage cfg={kept.cfg} hero={hero} look={look.sheet} mob={mob} ammoSrc={fx === "star" && kept.state.groups[0].ammoId ? itemImage(kept.state.groups[0].ammoId) : null} fx={fx} keys={keys} phase={phase} round={round} paused={tab !== null} cover={tab !== null} onDone={done}>
      {tab === null && phase !== "done" ? (
        <button type="button" onClick={() => open("gear")} className="absolute right-3 top-3 rounded-lg hud px-3.5 py-3 text-[14px] font-black hover:brightness-125 sm:right-4 sm:top-4 sm:px-4">
          換裝備<span className="hidden sm:inline">、造型、怪</span>
        </button>
      ) : null}
      {tab === null && phase !== "done" ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 hidden justify-center md:pointer-fine:flex">
          <div className="flex items-center gap-5 rounded-lg hud px-5 py-2.5">
            <p className="text-[13px] font-bold leading-snug"><span className="block text-[11px] opacity-85">{jobOption(shownJob)?.name} {kept.state.groups[0].level} 等</span>{weapon?.n}</p>
            <p className="flex items-center gap-2 text-[13px] font-bold leading-snug">
              {skill ? <img src={skillImage(skill.id)} alt="" width={32} height={32} /> : null}
              <span><span className="block text-[11px] opacity-85">{skill?.n ?? "普通攻擊"}</span>每下 {result ? hitText(result) : ""}</span>
            </p>
            {hints.map(([key, name]) => (
              <span key={name} className="flex items-center gap-1.5 text-[13px] font-bold"><kbd className="rounded border border-white/40 bg-white/15 px-1.5 py-0.5 text-[12px] font-black">{key}</kbd>{name}</span>
            ))}
          </div>
        </div>
      ) : null}
      {phase === "ready" && tab === null ? (
        <div className="absolute inset-x-3 top-[24%] flex justify-center">
          <div className="w-full max-w-[400px] rounded-[var(--radius-card)] bg-[color:var(--paper)] p-4 text-center">
            {invite ? (
              <>
                <p className="text-[19px] font-black leading-snug">朋友 60 秒打死 {invite.run.kills} 隻{base.monsters.find(entry => entry.id === invite.run.monsterId)?.n}</p>
                <p className="mt-0.5 text-[13px] font-bold ink-soft">{jobOption(invite.run.job)?.name} {invite.run.level} 等，最痛一下 {invite.run.best.toLocaleString()}</p>
                <button type="button" onClick={() => acceptInvite(invite)} className="mt-3 w-full rounded-md bg-[color:var(--maple)] py-3 text-[16px] font-black text-[color:var(--on-accent)]">用他的數值打打看</button>
                <button type="button" onClick={() => { setFriend(invite); setInvite(null); }} className="mt-2 w-full rounded-md border border-[color:var(--paper-edge)] py-2.5 text-[15px] font-bold">用我自己的</button>
              </>
            ) : (
              <>
                <p className="text-[19px] font-black leading-snug">60 秒打死幾隻{monster?.n}？</p>
                <p className="mt-0.5 text-[13px] font-bold ink-soft">{title}</p>
                {note ? <p className="mt-1 text-[13px] font-bold text-[color:var(--gold)]">{note}</p> : null}
                <button type="button" onClick={begin} className="mt-3 w-full rounded-md bg-[color:var(--maple)] py-3 text-[17px] font-black text-[color:var(--on-accent)] hover:brightness-110">開始打</button>
                <button type="button" onClick={() => open("gear")} className="mt-2 w-full rounded-md border border-[color:var(--paper-edge)] py-2.5 text-[15px] font-bold">先填我的裝備</button>
                {borrowed ? <button type="button" onClick={returnMine} className="mt-2 w-full py-1 text-[14px] font-bold text-[color:var(--sky)]">換回我自己的數值</button> : null}
              </>
            )}
          </div>
        </div>
      ) : null}
      {tab ? (
        <Panel tab={tab} onTab={setTab} onClose={() => setTab(null)} onStart={begin} playing={phase === "run"}>
          {tab === "gear" ? (
            <GearTab
              data={data} job={job} state={state} result={result} before={before} mode={mode} pending={!data} note={note ?? reason}
              onMode={next => { setMode(next); if (state && !borrowed) saveArena(localStore(), state, next); }}
              onJob={next => { setLevel(state?.groups[0].level ?? level); setJob(next); setNote(null); setPhase("ready"); setBefore(null); }}
              onLevel={next => { if (data && state) store(changeLevel(data, state, next), mode); }}
              onState={next => store(next, mode)}
              onReset={() => { if (data && state) store(startState(data, job, state.groups[0].level, null, null), mode); }}
            />
          ) : tab === "look" ? (
            <LookTab kind={look.kind} thumbs={{ ...look.thumbs, default: `/arena/thumb-${heroKey(shownJob, weaponType, HERO_KEYS).split("-")[0]}.webp` }} status={look.status} editHref={look.editHref} onPick={look.pick} />
          ) : tab === "mob" ? <MobTab data={data} state={state} onState={next => store(next, mode)} /> : (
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
  const [choice, setChoice] = useState<{ kind: LookKind; query: string }>(() => {
    const params = new URLSearchParams(search);
    // 紙娃娃頁按「穿這套去打怪」過來（?look=1&…）
    if (!params.has("look")) return readLook();
    params.delete("look");
    return { kind: "mine", query: params.toString() };
  });
  const [mine] = useState(() => (choice.kind === "mine" ? choice.query : readSessionText("avatar:last")));
  const [data, setData] = useState<AvatarData | null>(null);
  const [ready, setReady] = useState<{ key: string; sheet: Sheet | null } | null>(null);
  const needed = choice.kind !== "default" || wanted;
  useEffect(() => {
    if (!needed || data) return;
    let cancelled = false;
    loadAvatar().then(value => !cancelled && setData(value), () => {});
    return () => {
      cancelled = true;
    };
  }, [needed, data]);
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
  }, [key, choice.query, dress, data, type]);

  const thumb = (query: string | null) => {
    const outfit = query === null ? null : dress(query);
    return outfit && data ? characterUrl(outfit, data, { frame: 0, resize: 1, mode: 2 }) : null;
  };
  const gender = job >= 200 && job < 300 ? 1 : 0;
  return {
    kind: choice.kind,
    // 換武器時新的一套還沒到：先用預設造型，免得拿著舊武器
    sheet: key && ready?.key === key ? ready.sheet : null,
    status: !key ? ("idle" as const) : ready?.key !== key ? ("loading" as const) : ready.sheet ? ("idle" as const) : ("failed" as const),
    thumbs: { mine: thumb(mine), random: choice.kind === "random" ? thumb(choice.query) : null },
    editHref: `/plan/avatar${choice.kind !== "default" && choice.query ? `?${choice.query}` : ""}`,
    pick: (kind: LookKind) => {
      if (kind === "random") {
        if (data) setChoice({ kind, query: outfitQuery(randomOutfit(data, defaultOutfit(gender))) });
      } else setChoice({ kind, query: kind === "mine" ? mine ?? "" : "" });
    },
  };
}
