"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LoadingBlock } from "@/components/PlanShell";
import { jobParams, trackSettled } from "@/lib/analytics";
import { useBuildChoice } from "@/lib/build-choice";
import { localStore, recallJob, rememberJob } from "@/lib/damage-store";
import { loadGear, loadGuide, loadGuideCommon, loadMaps, loadMonsters, loadSkills, loadTraining } from "@/lib/data";
import {
  applyDamageLink,
  clampLevel,
  clampState,
  computeGroup,
  defaultState,
  diffText,
  groupLabels,
  monsterChoices,
  levelNoticeText,
  linkStartLevel,
  parseDamageLink,
  parseState,
  relevel,
  withMonster,
  withLeafWeapons,
  withSkill,
  type CalcData,
  type CalcState,
  type GroupConfig,
  type SharedConfig,
} from "@/lib/damage-view";
import { HEAL } from "@/lib/damage-skills";
import type { GearData } from "@/lib/gear";
import { minLevelFor } from "@/lib/jobs";
import { jobLineage } from "@/lib/planner";
import { useStoredProfile } from "@/lib/profile";
import type { GuideJob, MapRecord, Monster, Skill, TrainingRow } from "@/lib/types";
import { useVisitState } from "@/lib/visit-state";
import { KillCard } from "./KillCard";
import { GroupEditor, groupName, HowCard, ResultCard, SharedCard } from "./parts";

export type BaseData = { gear: GearData; skills: Map<number, Skill>; monsters: Monster[]; maps: Record<string, MapRecord>; training: TrainingRow[]; expToNext: number[] };

/** 這個職業一路上來的攻略（一轉→三轉）；載完才回物件，載不到的那轉是 undefined（畫面退回技能最高等級） */
export function useGuides(job: number): Record<number, GuideJob | undefined> | null {
  const [loaded, setLoaded] = useState<{ job: number; guides: Record<number, GuideJob | undefined> } | null>(null);
  useEffect(() => {
    if (job <= 0) return;
    let cancelled = false;
    const codes = jobLineage(job).filter(code => code > 0);
    Promise.all(codes.map(code => loadGuide(code).then(guide => [code, guide] as const, () => [code, undefined] as const))).then(entries => {
      if (!cancelled) setLoaded({ job, guides: Object.fromEntries(entries) });
    });
    return () => {
      cancelled = true;
    };
  }, [job]);
  return loaded?.job === job ? loaded.guides : null;
}

/** 算傷害要的共用資料（武器、技能、怪、地圖、練功表、經驗表）；練功場也用這支 */
export function useBaseData(): { base: BaseData | null; failed: boolean } {
  const [base, setBase] = useState<BaseData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadGear(), loadSkills(), loadMonsters(), loadMaps(), loadTraining(), loadGuideCommon()])
      .then(([gear, skills, monsters, maps, training, common]) => {
        if (!cancelled) setBase({ gear, skills: new Map(skills.map(skill => [skill.id, skill])), monsters, maps, training, expToNext: common.expTable.toNext });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return { base, failed };
}

/** 頁面的 Suspense 用（useSearchParams 要包）：伺服器畫的就是這個，跟角色讀好之前同一個樣子 */
export function DamageLoading() {
  return <Shell><LoadingBlock /></Shell>;
}

// min-h-dvh：讀取中、還沒選職業時很短，不撐住的話下面的問答會先在畫面裡、算好又被推走
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-3xl space-y-4 py-3 sm:py-6">
      <header>
        <h1 className="text-[26px] font-black tracking-tight sm:text-[32px]">傷害計算機</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed ink-soft">選武器、能力值、技能，看打一下多痛；兩套並排，直接看差多少。</p>
      </header>
      {children}
    </div>
  );
}

export function DamageCalculator() {
  const searchParams = useSearchParams();
  const { profile, loaded } = useStoredProfile();
  const { base, failed } = useBaseData();
  const [saved, setSaved] = useVisitState<string | null>("damage:state", null);
  const [active, setActive] = useVisitState<number>("damage:tab", 0);
  // 換職業：先記下要換成誰，等那個職業的攻略載好再算預設
  const [pendingJob, setPendingJob] = useState<number | null>(null);
  // 換職業時等級被拉到這個職業的最低等級（三轉 70）：寫一行說明，下次改等級或職業就收掉
  const [levelNotice, setLevelNotice] = useState<string | null>(null);
  // 換職業前畫面上的等級（換的當下記下來；等攻略載好算預設時，job 已經是新職業，startLevel 會被夾過，看不出原本幾等）
  const levelBeforeSwitch = useRef<number | null>(null);


  // 記下的設定：型別對才用；等級另外夾回這個職業的範圍（parseState 只看型別，不看轉職等級）
  const savedState = useMemo(() => {
    const parsed = parseState(saved);
    return parsed ? clampState(parsed) : null;
  }, [saved]);
  // 攻略文表下的連結帶 ?job=&level=&weapon=&skill=&targets=：這次瀏覽還沒動過計算機時先用它，只讀不存，使用者的角色不變。
  // 一定要用 useSearchParams：站內換頁算第一格時 window.location 還是上一頁，讀到空字串，之後也不會再讀
  const link = useMemo(() => (loaded ? parseDamageLink(searchParams.toString()) : null), [loaded, searchParams]);
  const job = pendingJob ?? savedState?.shared.job ?? link?.job ?? profile.job;
  const [buildTab] = useBuildChoice(Math.max(job, 0));
  const guides = useGuides(job);
  const data: CalcData | null = useMemo(
    // 楓葉商會的武器只在計算機併進選單；全幸、全智預設楓葉對雨傘／狼牙（withLeafWeapons）
    () => (base && guides ? withLeafWeapons({ ...base, guides }) : null),
    [base, guides],
  );
  const startLevel = Math.max(linkStartLevel(job, profile.level || 0, link), job > 0 ? minLevelFor(job) : 1);
  // 這個職業上次在這台電腦設好的（每個職業各一份，存在 damage-store）：這次瀏覽還沒動過時接上
  const stored = useMemo(() => (loaded && job > 0 ? recallJob(localStore(), job) : null), [loaded, job]);

  useEffect(() => {
    if (pendingJob === null || !data) return;
    const before = levelBeforeSwitch.current ?? savedState?.groups[0].level ?? startLevel;
    levelBeforeSwitch.current = null;
    const lowest = minLevelFor(pendingJob);
    setSaved(JSON.stringify(defaultState(data, pendingJob, Math.max(before, lowest), buildTab)));
    setLevelNotice(levelNoticeText(pendingJob, before));
    setPendingJob(null);
  }, [pendingJob, data, savedState, startLevel, buildTab, setSaved]);

  const state: CalcState | null = useMemo(() => {
    if (pendingJob !== null || !data || job <= 0) return null;
    if (savedState) return savedState;
    // 連結是要對答案的：開出來要跟表一樣，第二套點法也不套；沒帶連結就接上這個職業上次設好的
    const fresh =
      // 攻略文的連結照文章那套（不換楓葉預設），右組才對得上文章比的那把
      link?.job === job ? applyDamageLink(defaultState({ ...data, leafDefault: false }, job, startLevel, null), data, link) : stored ?? defaultState(data, job, startLevel, buildTab);
    // 練功測速的「算傷害」帶 ?mob=：這次瀏覽還沒動過計算機時先選好那隻怪
    const mob = Number(searchParams.get("mob"));
    return mob ? withMonster(fresh, data, mob) : fresh;
  }, [pendingJob, data, job, savedState, startLevel, buildTab, link, stored, searchParams]);

  // 怪物選單、打的怪、兩組的結果：每次按 −／＋ 都會重畫，不重算（選單要重排一百多隻怪，兩組要各算一遍）
  const choices = useMemo(() => (base ? monsterChoices(base.monsters, base.maps) : []), [base]);
  // 群體治癒只打得到不死系（v0.88 使用者：只顯示群體治癒打到的怪）：怪物選單、一下兩下名單都只剩不死系
  const heal = state?.shared.skillId === HEAL;
  const shownChoices = useMemo(() => (heal ? choices.filter(choice => choice.monster.und) : choices), [heal, choices]);
  const target = useMemo(
    () => (data && state && state.shared.monsterId !== null ? data.monsters.find(monster => monster.id === state.shared.monsterId) ?? null : null),
    [data, state],
  );
  const calc = useMemo(() => {
    if (!data || !state) return null;
    const results = [computeGroup(data, state.shared, state.groups[0], target), computeGroup(data, state.shared, state.groups[1], target)] as const;
    const labels = groupLabels(state.groups, data.gear.weapons);
    return { results, labels, diff: diffText(labels, results[0], results[1]) };
  }, [data, state, target]);

  if (failed) return <Shell><p className="rounded-xl bg-[color:var(--gold-wash)] px-3 py-2 text-[13px]">資料讀取失敗，重新整理一次試試。</p></Shell>;
  if (!loaded) return <Shell><LoadingBlock /></Shell>;

  const update = (next: CalcState) => {
    setSaved(JSON.stringify(next));
    rememberJob(localStore(), next);
    // 只算玩家自己動過的（一進來的預設結果不算）；一直在調只送停下來那次
    const monster = next.shared.monsterId !== null ? data?.monsters.find(entry => entry.id === next.shared.monsterId)?.n : undefined;
    trackSettled("calc-damage", "calc_result", { tool: "damage", ...jobParams(next.shared.job, next.groups[0].level), monster });
  };
  const pickJob = (next: number) => {
    setLevelNotice(null);
    // 這個職業設過：直接換回上次那套（等級也是那時的），不重算預設
    const previous = recallJob(localStore(), next);
    if (previous) {
      levelBeforeSwitch.current = null;
      setPendingJob(null);
      setSaved(JSON.stringify(previous));
      return;
    }
    // ??=：攻略還在載時又換一次職業，留第一次換之前畫面上的等級（那時 state 是 null，savedState 還是換之前那份）
    levelBeforeSwitch.current ??= state?.groups[0].level ?? savedState?.groups[0].level ?? (profile.level || null);
    setPendingJob(next);
  };

  if (job <= 0) {
    return (
      <Shell>
        <SharedCard data={null} state={null} job={job} onJob={pickJob} onShared={() => {}} onLevel={() => {}} levelNotice={null} choices={choices} />
        <p className="rounded-[var(--radius-card)] border border-dashed border-[color:var(--paper-edge)] px-4 py-8 text-center text-[15px] ink-soft">
          {job === 0 ? "轉職後才有攻擊技能可以算，先選一個職業看看" : "先選職業，下面就會算出來"}
        </p>
      </Shell>
    );
  }
  // 換職業、資料還在載：共用設定卡照樣畫在原位（職業那格的焦點才不會掉），載入中的字放在它下面
  if (!data || !state || !calc) {
    return (
      <Shell>
        <SharedCard data={data} state={state} job={job} onJob={pickJob} onShared={() => {}} onLevel={() => {}} levelNotice={levelNotice} choices={choices} />
        <LoadingBlock label="整理武器、技能跟怪物中…" />
      </Shell>
    );
  }

  // 換成群體治癒、選的怪不是不死系時，withSkill 順便換成不死系
  const setShared = (patch: Partial<SharedConfig>) => update(withSkill(state, patch, choices));
  const setGroup = (index: 0 | 1, next: GroupConfig) =>
    update({ ...state, groups: (index === 0 ? [next, state.groups[1]] : [state.groups[0], next]) as [GroupConfig, GroupConfig] });
  const { results, labels, diff } = calc;
  const tab = (active === 1 ? 1 : 0) as 0 | 1;

  return (
    <Shell>
      <SharedCard
        data={data}
        state={state}
        job={job}
        onJob={pickJob}
        onShared={setShared}
        onLevel={level => {
          // 打的等級不合理（三轉打 50、打 200）：夾回範圍並寫明；合法的就把說明收掉
          setLevelNotice(levelNoticeText(job, level));
          // 夾完還是原本的等級（三轉在 70 又打 50）就不重算，免得把手改過的能力值、武器攻擊洗掉
          if (clampLevel(job, level) !== state.groups[0].level) update(relevel(data, state, level));
        }}
        levelNotice={levelNotice}
        choices={shownChoices}
      />
      <ResultCard data={data} state={state} labels={labels} results={results} target={target} diff={diff} />
      <KillCard data={data} state={state} active={tab} label={groupName(tab, labels)} onPick={monsterId => setShared({ monsterId })} choices={shownChoices} />
      <GroupEditor data={data} state={state} result={results[tab]} active={tab} onActive={index => setActive(index)} onGroup={setGroup} />
      <HowCard data={data} job={job} level={state.groups[0].level} />
    </Shell>
  );
}
