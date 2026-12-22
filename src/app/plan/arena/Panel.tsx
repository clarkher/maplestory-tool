"use client";

/** 練功場右邊（手機是下面）的面板：裝備數值（簡易／複雜）、外觀、怪、按鍵 */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DraftNumber, GroupFields, LevelStepper, Row, SELECT } from "@/app/plan/damage/parts";
import { ChoiceGroup } from "@/components/ChoiceGroup";
import { CloseIcon } from "@/components/Icons";
import { OPTION_OFF, OPTION_ON } from "@/components/option-style";
import { Sprite } from "@/components/route/bits";
import { ACTIONS, defaultKeys, isBlocked, keyLabel, rebind, type Action, type Keys } from "@/lib/arena/keys";
import { altSkills, arenaMobs, arenaSkills, fixState, type Extra } from "@/lib/arena/config";
import { ACCURACY_MAX } from "@/lib/arena/store";
import { isMagicJob } from "@/lib/gear";
import { ARENA_JOB_GROUPS } from "@/lib/arena/jobs";
import type { Mode } from "@/lib/arena/store";
import { BASIC_ATTACK, HEAL } from "@/lib/damage-skills";
import { hitChance } from "@/lib/damage";
import { computeGroup, HEAL_ASSUMPTION, damageLinkHref, type CalcData, type CalcState, type GroupResult } from "@/lib/damage-view";
import { monsterImage, skillImage } from "@/lib/asset-paths";
import { jobAvatar } from "@/lib/jobs";

export type Tab = "gear" | "look" | "mob" | "keys";
export type LookKind = "default" | "mine" | "random";
const TABS: Array<{ key: Tab; name: string }> = [{ key: "gear", name: "裝備數值" }, { key: "look", name: "外觀" }, { key: "mob", name: "怪" }, { key: "keys", name: "按鍵" }];
const PLAIN = "rounded-md border border-[color:var(--paper-edge)] bg-[color:var(--glass-strong)] px-3 py-2 text-[14px] font-bold hover:border-[color:var(--ink-faint)]";

export const hitText = (result: GroupResult) => (result.ok && result.vs ? `${result.vs.hit.min.toLocaleString()}～${(result.vs.crit ?? result.vs).hit.max.toLocaleString()}` : null);
/** hitRate＝填了命中後打中的機率：會打空就要多出幾次手 */
export function killText(result: GroupResult, hitRate = 1): string | null {
  if (!result.ok || !result.vs) return null;
  if (hitRate <= 0) return "打不中";
  const avg = Math.round((result.vs.kills.avg / hitRate) * 10) / 10;
  return avg > 100 ? "幾乎打不動" : `約 ${avg} 次打死`;
}

export function Panel({ tab, onTab, onClose, onStart, waiting, playing, children }: { tab: Tab; onTab: (tab: Tab) => void; onClose: () => void; onStart: () => void; waiting: boolean; playing: boolean; children: React.ReactNode }) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  return (
    <section aria-label="練功場設定" className="absolute inset-x-0 bottom-0 flex h-[62%] flex-col border-t border-[color:var(--paper-edge)] bg-[color:var(--paper)] md:inset-y-0 md:left-auto md:right-0 md:h-auto md:w-[380px] md:border-l md:border-t-0">
      <div className="flex items-stretch border-b border-[color:var(--paper-edge)]">
        <div
          role="tablist"
          aria-label="設定分頁"
          className="flex flex-1"
          onKeyDown={event => {
            const way = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
            if (!way) return;
            event.preventDefault();
            const list = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')].filter(entry => entry.offsetParent);
            const next = list[(list.findIndex(entry => entry.getAttribute("aria-selected") === "true") + way + list.length) % list.length];
            next.focus();
            next.click();
          }}
        >
          {TABS.map(entry => (
            <button
              key={entry.key}
              type="button"
              role="tab"
              aria-selected={tab === entry.key}
              aria-controls="arena-panel"
              tabIndex={tab === entry.key ? 0 : -1}
              onClick={() => onTab(entry.key)}
              className={`flex-1 py-3 text-[14px] font-bold ${entry.key === "keys" ? "hidden md:pointer-fine:block" : ""} ${tab === entry.key ? "shadow-[inset_0_-2px_0_var(--maple)]" : "ink-soft hover:text-[color:var(--ink)]"}`}
            >
              {entry.name}
            </button>
          ))}
        </div>
        <button type="button" aria-label={playing ? "關掉設定，回去打" : "關掉設定"} onClick={onClose} className="px-3.5 ink-soft hover:text-[color:var(--ink)]"><CloseIcon size={20} /></button>
      </div>
      <div id="arena-panel" role="tabpanel" aria-label={TABS.find(entry => entry.key === tab)?.name} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-2.5">{children}</div>
      <div className="border-t border-[color:var(--paper-edge)] p-3">
        <button type="button" onClick={onStart} disabled={waiting} className="w-full disabled:opacity-60 rounded-md bg-[color:var(--maple)] py-3 text-[16px] font-black text-[color:var(--on-accent)] hover:brightness-110">{waiting ? "換數值中…" : "用這套打 60 秒"}</button>
      </div>
    </section>
  );
}

export function GearTab({ data, job, state, result, before, mode, pending, note, extra, onExtra, onMode, onJob, onLevel, onState, onReset }: {
  data: CalcData | null; job: number; state: CalcState | null; result: GroupResult | null;
  /** 打開面板時那套每下多少：改了數值馬上看得到差多少 */
  before: string | null;
  mode: Mode; pending: boolean; note: string | null;
  /** 命中跟第二招：計算機沒有這兩格，練功場自己記 */
  extra: Extra; onExtra: (extra: Extra) => void;
  onMode: (mode: Mode) => void; onJob: (job: number) => void; onLevel: (level: number) => void; onState: (state: CalcState) => void; onReset: () => void;
}) {
  const skills = useMemo(() => (data && state ? arenaSkills(data, state) : []), [data, state]);
  const seconds = useMemo(() => (data && state ? altSkills(data, state) : []), [data, state]);
  const avatar = jobAvatar(job);
  const now = result ? hitText(result) : null;
  const monster = data?.monsters.find(entry => entry.id === state?.shared.monsterId);
  const skill = data && state ? data.skills.get(state.shared.skillId) : undefined;
  const group = state?.groups[0];
  const rate = group && monster && extra.accuracy && !isMagicJob(job) ? hitChance(extra.accuracy, group.level, monster) : 1;
  return (
    <>
      <div className="sticky -top-2.5 z-10 -mx-1 rounded-lg bg-[color:var(--maple-wash)] px-3 py-2" aria-live="polite" data-arena-result>
        <p className="text-[18px] font-black leading-snug">{pending || !result ? "換職業中…" : now ? `${skill?.n ?? "普通攻擊"}每下 ${now}` : result.ok ? "先選一隻怪" : result.reason}</p>
        <p className="text-[12px] font-bold ink-soft">
          {result && monster ? `${monster.n} ${killText(result, rate) ?? ""}${result.ok && result.hits > 1 ? `，一次打 ${result.hits} 下` : ""}` : ""}
          {before && now && before !== now ? `・改之前每下 ${before}` : ""}
        </p>
      </div>
      <div className="py-2.5"><ChoiceGroup label="設定" options={["簡易設定", "複雜設定"]} value={mode === "full" ? "複雜設定" : "簡易設定"} onChange={option => onMode(option === "複雜設定" ? "full" : "simple")} /></div>
      {note ? <p role="status" className="mb-1 rounded-lg bg-[color:var(--gold-wash)] px-2.5 py-1.5 text-[12px] font-bold">{note}</p> : null}
      <Row label="職業">
        {avatar ? <Sprite src={avatar} size={22} /> : null}
        <select aria-label="職業" className={SELECT} value={job} onChange={event => onJob(Number(event.target.value))}>
          {ARENA_JOB_GROUPS.map(entry => (
            <optgroup key={entry.label} label={entry.label}>
              {entry.options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
            </optgroup>
          ))}
        </select>
      </Row>
      {data && state && group && result ? (
        <>
          <Row label="等級"><LevelStepper job={job} value={group.level} onLevel={onLevel} /></Row>
          <Row label="技能">
            {skill ? <Sprite src={skillImage(skill.id)} size={22} /> : null}
            <select
              aria-label="技能"
              className={SELECT}
              value={state.shared.skillId}
              onChange={event => {
                const skillId = Number(event.target.value);
                const skillLevel = skillId === BASIC_ATTACK ? 1 : group.levels[skillId] || (data.skills.get(skillId)?.levels?.length ?? 1);
                // 群體治癒只打得到不死系：怪不合就換一隻
                onState(fixState(data, { ...state, shared: { ...state.shared, skillId, skillLevel } }));
              }}
            >
              {skills.map(id => <option key={id} value={id}>{id === BASIC_ATTACK ? "普通攻擊" : data.skills.get(id)?.n}</option>)}
            </select>
            {mode === "full" && skill?.levels?.length ? (
              <select aria-label="技能等級" className={SELECT} value={state.shared.skillLevel} onChange={event => onState({ ...state, shared: { ...state.shared, skillLevel: Number(event.target.value) } })}>
                {skill.levels.map((_, index) => <option key={index} value={index + 1}>Lv.{index + 1}</option>)}
              </select>
            ) : null}
          </Row>
          <Row label="第二招">
            <select aria-label="第二招" className={SELECT} value={extra.alt !== null && seconds.includes(extra.alt) ? extra.alt : ""} onChange={event => onExtra({ ...extra, alt: event.target.value === "" ? null : Number(event.target.value) })}>
              <option value="">不用</option>
              {seconds.map(id => <option key={id} value={id}>{id === BASIC_ATTACK ? "普通攻擊" : data.skills.get(id)?.n}</option>)}
            </select>
          </Row>
          {mode === "full" && !isMagicJob(job) ? (
            <Row label="命中">
              <span className="text-[12px] ink-soft">{extra.accuracy && monster ? `打中 ${Math.round(rate * 100)}%` : "沒填就每下都中"}</span>
              <DraftNumber aria-label="命中（看能力視窗，沒填就每下都中）" className={`${SELECT} w-16 text-center`} min={0} max={ACCURACY_MAX} value={extra.accuracy} onCommit={accuracy => onExtra({ ...extra, accuracy })} />
            </Row>
          ) : null}
          <GroupFields data={data} job={job} group={group} result={result} side={0} simple={mode === "simple"} onGroup={next => onState({ ...state, groups: [next, state.groups[1]] })} />
          {mode === "simple" ? (
            <p className="py-2 text-[12px] ink-faint">能力值{group.stats.STR}／{group.stats.DEX}／{group.stats.INT}／{group.stats.LUK}（力敏智幸）、技能等級、增益先用建議值；要改就切到「複雜設定」，改過的照樣算進去{rate < 1 ? `。你填過命中 ${extra.accuracy}，只打中 ${Math.round(rate * 100)}%` : ""}</p>
          ) : null}
          <div className="flex flex-wrap gap-2 py-2">
            <button type="button" className={PLAIN} onClick={onReset}>照預設重設</button>
            <Link className={PLAIN} href={damageLinkHref(job, group.level, { weapon: group.weaponId, skill: state.shared.skillId, str: group.stats.STR, dex: group.stats.DEX, int: group.stats.INT, luk: group.stats.LUK })}>到傷害計算機比兩把武器</Link>
          </div>
          {state.shared.skillId === HEAL ? <p className="pb-1 text-[12px] ink-soft">{HEAL_ASSUMPTION}</p> : null}
          <p className="text-[11px] ink-faint">到計算機要再填一次武器攻擊</p>
          <p className="text-[11px] ink-faint">每個職業的數值都記在這台裝置，下次打開接著測</p>
        </>
      ) : <p className="py-6 text-center text-[14px] ink-soft">整理武器跟技能中…</p>}
    </>
  );
}

export function LookTab({ kind, thumbs, status, editHref, onPick }: {
  kind: LookKind; thumbs: Record<LookKind, string | null>; status: "idle" | "loading" | "failed"; editHref: string; onPick: (kind: LookKind) => void;
}) {
  const names: Record<LookKind, string> = { default: "預設造型", mine: "我的紙娃娃", random: "隨機抽一套" };
  return (
    <div className="space-y-3 py-1">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="外觀">
        {(Object.keys(names) as LookKind[]).map(entry => (
          <button key={entry} type="button" aria-pressed={kind === entry} disabled={entry === "mine" && !thumbs.mine} onClick={() => onPick(entry)} className={`flex flex-col items-center gap-1 rounded-lg border px-1 pb-2 pt-2 text-[13px] font-bold disabled:opacity-60 ${kind === entry ? OPTION_ON : OPTION_OFF}`}>
            <span className="flex h-[92px] items-end justify-center">
              {thumbs[entry] ? <Image src={thumbs[entry]} alt="" width={90} height={92} unoptimized className="max-h-[92px] w-auto object-contain" /> : <span className="self-center px-1 text-[12px] ink-faint">{entry === "mine" ? "還沒配過" : "按一下抽"}</span>}
            </span>
            {names[entry]}
          </button>
        ))}
      </div>
      <p role="status" className="min-h-[1.2em] text-[13px] font-bold">{status === "loading" ? "換裝中，可以先開打" : status === "failed" ? "這套的圖載不到，先用預設造型" : ""}</p>
      <Link href={editHref} className={`${PLAIN} block text-center`}>去紙娃娃換造型</Link>
      <p className="text-[12px] ink-faint">外觀不影響傷害，手上拿的是「裝備數值」選的那把</p>
    </div>
  );
}

export function MobTab({ data, state, extra, onState }: { data: CalcData | null; state: CalcState | null; extra: Extra; onState: (state: CalcState) => void }) {
  const list = useMemo(
    () => (data && state ? arenaMobs(data.monsters, state.shared.skillId).map(monster => ({ monster, result: computeGroup(data, state.shared, state.groups[0], monster) })) : []),
    [data, state],
  );
  if (!state) return null;
  return (
    <>
      <p className="mb-2 text-[12px] ink-faint">這張圖是練習用的，怪可以自己換</p>
      {state.shared.skillId === HEAL ? <p className="mb-2 text-[12px] font-bold">群體治癒只打得到不死系的怪</p> : null}
      <ul className="space-y-1.5">
        {list.map(({ monster, result }) => (
          <li key={monster.id}>
            <button type="button" aria-pressed={state.shared.monsterId === monster.id} onClick={() => onState({ ...state, shared: { ...state.shared, monsterId: monster.id } })} className={`flex w-full items-center gap-3 rounded-lg border px-3 py-1.5 text-left ${state.shared.monsterId === monster.id ? OPTION_ON : OPTION_OFF}`}>
              <span className="flex w-11 shrink-0 justify-center"><Sprite src={monsterImage(monster.id)} size={40} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-black">{monster.n} Lv.{monster.lv}</span>
                <span className="block text-[12px] font-bold ink-soft">HP {monster.hp.toLocaleString()}・經驗 {monster.exp.toLocaleString()}</span>
              </span>
              <span className="text-right text-[12px] font-bold">{killText(result, extra.accuracy && !isMagicJob(state.shared.job) ? hitChance(extra.accuracy, state.groups[0].level, monster) : 1)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function KeysTab({ keys, onKeys }: { keys: Keys; onKeys: (keys: Keys) => void }) {
  const [waiting, setWaiting] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!waiting) return;
    const listen = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.code === "Escape") {
        setWaiting(null);
        setNote("");
        return;
      }
      if (isBlocked(event.code)) {
        setNote("這個鍵不能用，換一個");
        return;
      }
      const { keys: next, swapped } = rebind(keys, waiting, event.code);
      onKeys(next);
      setNote(swapped ? `跟「${ACTIONS.find(entry => entry.key === swapped)!.name.replace(/（.*/, "")}」對調了` : "換好了");
      setWaiting(null);
    };
    // 第一時間攔下來，Alt、空白鍵才不會先去開選單、按到按鈕
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, [waiting, keys, onKeys]);
  const ctrl = keys.attack.some(code => code.startsWith("Control")) || keys.jump.some(code => code.startsWith("Control"));
  return (
    <>
      <p className="pb-1 text-[13px] ink-soft">點一下右邊的鍵，再按你習慣的鍵</p>
      {ACTIONS.map(({ key, name }) => (
        <Row key={key} label={name}>
          <button type="button" aria-label={`${name}：${keyLabel(keys[key][0])}，按一下換鍵`} onClick={() => { setWaiting(key); setNote(""); }} className={`min-w-[92px] rounded-md border px-3 py-1.5 text-[14px] font-black ${waiting === key ? OPTION_ON : OPTION_OFF}`}>
            {waiting === key ? "按一個鍵…" : keyLabel(keys[key][0])}
          </button>
          {keys[key][1] ? <span className="text-[12px] ink-faint">或 {keyLabel(keys[key][1])}</span> : null}
        </Row>
      ))}
      <p role="status" className="min-h-[1.6em] py-1 text-[13px] font-bold">{note}</p>
      <button type="button" className={PLAIN} onClick={() => { onKeys(defaultKeys()); setNote("還原成預設的鍵了"); setWaiting(null); }}>還原預設</button>
      {ctrl ? <p className="pt-2 text-[12px] ink-faint">用 Ctrl 的時候別同時按 W，瀏覽器會把分頁關掉</p> : null}
    </>
  );
}
