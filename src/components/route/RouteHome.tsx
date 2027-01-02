"use client";

import Link from "@/components/PageLink";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "@/components/Icons";
import { LoadingBlock } from "@/components/PlanShell";
import { itemImage, loadGuide, monsterImage } from "@/lib/data";
import { dataSyncedText, formatNumber } from "@/lib/format";
import { eventLabel, ongoingEvents, type EventLink } from "@/lib/guide-events";
import {
  cachedGuides, guideJobs, guidesFor, loadHomeData, peekHomeData, settleGuides, type GuideState, type HomeData,
} from "@/lib/home-data";
import { isSecondJob, isThirdJob, jobOption, jobTier, normalizeJob, previousJob, stageJob } from "@/lib/jobs";
import { effectiveLevels, goChecker, longRunNow, mainPick, nowQuests, pqJustClosed } from "@/lib/now-plan";
import { useProfile } from "@/lib/profile";
import { sessionMemo } from "@/lib/session-memo";
import { bandOf, bandsFor, isIslandMap } from "@/lib/route-planner";
import type { Monster } from "@/lib/types";
import { useNowAfterMount } from "@/lib/use-now";
import { useVisitState } from "@/lib/visit-state";
import { track } from "@/lib/analytics";
import { ArenaCard, AvatarShowcase } from "./AvatarShowcase";
import { CalcPickCard } from "./CalcPickCard";
import { CharacterBar } from "./CharacterBar";
import { GearCard } from "./GearCard";
import { NowCard, NowCardSkeleton } from "./NowCard";
import { SourceTag, Sprite } from "./bits";
import { RouteTimeline } from "./RouteTimeline";
import { earlierJobLevels } from "@/lib/skill-plan";
import { SkillStrip } from "./SkillStrip";
import { TodoList } from "./TodoList";
import { articleFor, type ArticleEntry } from "@/lib/article-entry";

export type GuideStatus = GuideState["status"];

/**
 * 硬重新整理時、React 接手之前就先跑（伺服器畫的版本裡的一小段 script，排在大標前面）：本機存過完整的角色（職業＋等級）
 * 就在 <html> 標 data-profile="saved"，讓伺服器畫的版本換成存過角色的樣子（大標、選單、入口卡藏起來，換成讀取中，頁尾擠到畫面外）。
 * <html> 本來就有 suppressHydrationWarning（深色模式也是這樣先標上去），不會跟 React 對不起來。站內換頁一開始就讀得到角色，不會畫這段。
 */
const SAVED_PROFILE_HINT = `try{var p=JSON.parse(localStorage.getItem("ms-profile")||"null");if(p&&p.level>0&&p.job>=0)document.documentElement.dataset.profile="saved"}catch(e){}`;

/**
 * articles：分等級攻略文清單（伺服器讀檔傳進來；v1.85 主推卡下面連到你這段的那篇）。
 * events、builtAt：有寫活動起訖的攻略跟建置時間（v3.40，入口清單最上面列現在進行中的活動）。
 */
export function RouteHome({ articles = [], events = [], builtAt = 0 }: { articles?: readonly ArticleEntry[]; events?: readonly EventLink[]; builtAt?: number } = {}) {
  // 站內換頁進來時角色、遊戲資料、攻略都同步拿（這次瀏覽載過的）：第一個畫面就是完整路線，不先畫讀取中、骨架
  const { profile: stored, setProfile, loaded } = useProfile();
  const profile = useMemo(() => ({ level: stored.level, job: normalizeJob(stored.job) }), [stored]);
  const [data, setData] = useState<HomeData | null>(peekHomeData);
  const [guideState, setGuideState] = useState<GuideState>(() => ({ job: profile.job, ...guidesFor(profile.job, new Map()) }));
  const [error, setError] = useState<string | null>(null);

  // 換職業的那一次渲染就把攻略換好（React「props 變了就在渲染時調整 state」的寫法）：載過的直接用、沒載過的先放骨架，
  // 不會先拿上一個職業的攻略狀態畫一張不對的主推卡
  let shownGuides = guideState;
  if (shownGuides.job !== profile.job) {
    shownGuides = { job: profile.job, ...guidesFor(profile.job, guideState.guides) };
    setGuideState(shownGuides);
  }
  const { guides, status: guideStatus } = shownGuides;

  useEffect(() => {
    // 一開始就拿到了（這次瀏覽載過）就不用再載
    if (data) return;
    loadHomeData()
      .then(setData)
      .catch(loadError => setError(String(loadError.message ?? loadError)));
  }, []);

  // 載整條職業線的攻略：路線前面幾段用的是上一轉的內容（三轉 111 → 111、110、100）；都載過的上面已經直接用了。
  // 快速切換職業時，晚回來的舊請求不能蓋掉新的；攻略載不到也不擋遊戲資料那部分。
  useEffect(() => {
    const job = profile.job;
    const wanted = guideJobs(job);
    if (cachedGuides(wanted).size === wanted.length) {
      // 都載過了：畫面若還停在讀取中、讀取失敗（剛好在這次渲染之後才載好、或被選單的預載重抓成功），換成載好的
      setGuideState(previous => settleGuides(previous, job));
      return;
    }
    let cancelled = false;
    Promise.all(wanted.map(code => loadGuide(code).then(guide => [code, guide] as const)))
      .then(entries => {
        if (cancelled) return;
        setGuideState(previous => (previous.job === job ? { job, guides: new Map([...previous.guides, ...entries]), status: "ready" } : previous));
      })
      .catch(() => {
        if (!cancelled) setGuideState(previous => (previous.job === job ? { ...previous, status: "failed" } : previous));
      });
    return () => {
      cancelled = true;
    };
  }, [profile.job]);

  const ready = loaded && profile.level > 0 && profile.job >= 0;
  const stage = stageJob(profile.job, profile.level);
  const stageGuide = stage ? guides.get(stage) : undefined;
  // 一轉攻略常同時有好幾條主流（海盜分打手線、槍手線），選了二轉或三轉就挑那條二轉的
  const secondJob = isThirdJob(profile.job) ? previousJob(profile.job) : isSecondJob(profile.job) ? profile.job : 0;
  const branchName = secondJob ? jobOption(secondJob)?.name : undefined;
  // 等級段只跟職業有關；固定同一個陣列，升級路線的標籤 memo 才不會每次重算
  const bands = useMemo(() => bandsFor(profile.job), [profile.job]);

  // 推算記在這次瀏覽裡（session-memo）：換頁離開首頁再回來，資料跟角色沒變就直接拿上次算好的，慢手機換頁比較快。
  // 用到的函式本身也放進依賴：開發時改了 now-plan.ts，熱更新換成新函式就會重算，不會拿舊程式算的結果（正式版函式不會變）
  const effective = useMemo(
    () => (data ? sessionMemo("home:effective", [effectiveLevels, data.quests, data.monsters, data.common], () => effectiveLevels(data.quests, data.monsters, data.common)) : null),
    [data],
  );
  // 先解展開任務細節時，「要先完成」寫前置任務的名字
  const questNames = useMemo(() => new Map((data?.quests ?? []).map(quest => [quest.id, quest.n])), [data]);

  // 城鎮走得到才給「去」（跟主推卡的「帶我去」同一個條件，等級不夠過傑夫的不給；真資料測試用同一支 goChecker）
  const canGo = useMemo(
    () => (data ? goChecker(data.graph, data.maps, data.nearestTown) : () => false),
    [data],
  );
  // 這一轉的攻略還在載入（主推卡放骨架）；升級路線也先不照主推寫標籤，免得先寫一張遊戲資料的圖又換掉
  const guideLoading = stage > 0 && !stageGuide && guideStatus === "loading";

  const plan = useMemo(() => {
    if (!data || !ready || !effective) return null;
    // 主推卡、先解、長線也記在這次瀏覽裡：資料、攻略、等級、職業都一樣就直接拿上次的
    const deps = [
      mainPick, nowQuests, longRunNow, pqJustClosed,
      data.quests, data.monsters, data.common, data.training, data.maps, data.graph, data.nearestTown, effective, stageGuide, profile.level, profile.job,
    ];
    return sessionMemo("home:plan", deps, () => {
      const monsterIndex = new Map(data.monsters.map(monster => [monster.id, monster]));
      const pick = mainPick({
        level: profile.level,
        job: profile.job,
        guide: stageGuide,
        common: data.common,
        training: data.training,
        monsters: data.monsters,
        maps: data.maps,
        graph: data.graph,
        nearestTown: data.nearestTown,
      });
      const todo = nowQuests({
        level: profile.level,
        job: profile.job,
        quests: data.quests,
        monsters: data.monsters,
        common: data.common,
        maps: data.maps,
        effective,
      });
      // 長線跟先解同一批候選（實際等級、過期都套），規則在 now-plan 的 longRunNow
      const longRun = longRunNow({
        level: profile.level,
        job: profile.job,
        quests: data.quests,
        monsters: data.monsters,
        common: data.common,
        maps: data.maps,
        effective,
      }).slice(0, 3);
      // 組隊任務剛過遊戲上限（超綠 30 等）時，主推卡說一聲
      const pqClosed = pqJustClosed(data.common, profile.job, profile.level, data.quests);
      return { monsterIndex, pick, todo, longRun, pqClosed };
    });
  }, [data, ready, effective, profile, stageGuide]);

  const article = articleFor(articles, profile.job, profile.level);

  if (error) {
    return <p className="py-10 text-center text-sm ink-soft">資料讀取失敗：{error}。重新整理一次試試。</p>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3.5 py-3 sm:py-6">
      {/* 硬重新整理那一下，伺服器畫的版本還不知道你有沒有存角色：畫面畫出來之前先看本機（SAVED_PROFILE_HINT），
          存過角色的人「你現在幾等、什麼職業？」看不見、位置照留（頁面不會跳），才不會以為角色被清掉；第一次來的人照常第一時間看到 */}
      {loaded ? null : <script dangerouslySetInnerHTML={{ __html: SAVED_PROFILE_HINT }} />}
      {/* v1.71：紙娃娃輪播（使用者選 A）。第一次來的人放最上面、存過角色的人放角色列下面（下面那個）；導覽列照舊不放 */}
      {!ready ? <AvatarShowcase className={loaded ? "" : "[[data-profile=saved]_&]:hidden"} /> : null}
      {!ready ? (
        <header className={loaded ? "px-1 pt-2 text-center" : "px-1 pt-2 text-center [[data-profile=saved]_&]:invisible"}>
          {/* v2.01：大標上面一行說清楚這是哪個版本的站（使用者選 D2：不寫「最」） */}
          <p className="mb-1 text-[13px] font-bold tracking-wide text-[color:var(--maple)]">台服楓之谷經典版 攻略資料站</p>
          <h1 className="text-[26px] font-black leading-tight sm:text-[34px]">你現在幾等、什麼職業？</h1>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed ink-soft">
            選好之後，直接告訴你現在去哪練、先解哪些任務、技能點哪個。
          </p>
        </header>
      ) : (
        <h1 className="sr-only">我的升級路線</h1>
      )}

      {/* 第一次來的人第一格就是選單，之後一格都不動；以前先放比選單矮的讀取中，換成選單時入口卡被往下推 230px（375 位移 0.15）。
          讀取中只留給存過角色的人，他們的角色列要等讀到本機才知道長怎樣 */}
      {loaded ? null : (
        <div className="hidden [[data-profile=saved]_&]:block">
          <LoadingBlock label="讀取你的角色…" />
        </div>
      )}
      <CharacterBar profile={profile} onChange={setProfile} pending={!loaded} />

      {/* 存過角色的人：輪播放角色列下面，主推卡才不會被推走；硬重新整理還沒讀到角色時先佔位不顯示（跟入口卡同一招） */}
      {ready ? <AvatarShowcase /> : null}
      {loaded ? null : <AvatarShowcase className="hidden invisible [[data-profile=saved]_&]:block" />}
      <ArenaCard />
      {/* 進行中的活動（v1.19 萬聖節，v3.40 起照活動日期自動列）、未來視（v1.68）、公會徽章（v1.82）的入口收成一張清單（v1.97 A 第 3 輪） */}
      <HomeLinks pending={!loaded} events={events} builtAt={builtAt} />

      {/* 至少佔一個螢幕高：從捲到底的長頁換過來時，首頁頂端被推出畫面，Next 才會捲回頂端。只比螢幕高一點的話，
          位置被截在頁底、頁尾也在畫面裡，路線長出來時瀏覽器的捲動錨定會把畫面一路推到頁底 */}
      {ready && !data ? (
        <div className="min-h-dvh">
          <LoadingBlock label="幫你排路線…" />
        </div>
      ) : null}

      {ready && data && plan ? (
        <>
          {/* 這一轉的攻略還在載入：先放骨架，不先推一張遊戲資料的圖、攻略到了又換掉 */}
          {guideLoading ? (
            <NowCardSkeleton label={`Lv.${profile.level} ${jobOption(profile.job)?.name ?? "初心者"}・現在去這裡`} />
          ) : plan.pick ? (
            <NowCard
              pick={plan.pick}
              level={profile.level}
              jobName={jobOption(profile.job)?.name ?? "初心者"}
              maps={data.maps}
              monsters={plan.monsterIndex}
              routable={data.routable}
              pqClosed={plan.pqClosed}
            />
          ) : (
            <p className="rounded-xl bg-[color:var(--gold-wash)] px-3 py-2 text-[13px]">這個等級目前找不到適合的練功圖。</p>
          )}

          {/* 你這段等級的攻略文（v1.85 使用者選 A：本來只有職業頁底下連得到）；這個職業、等級沒有那篇就不放 */}
          {article ? (
            <Link href={article.href} className="tap-safe flex items-center justify-between gap-3 rounded-[var(--radius-card)] glass px-4 py-3 text-sm font-bold hover:text-[color:var(--maple)]">
              <span>
                {jobOption(profile.job)?.name} {article.from}～{article.to} 等攻略
                <span className="block text-[13px] font-medium ink-soft">去哪練、幾下打死、必解任務，一篇看完</span>
              </span>
              <ChevronRight size={16} />
            </Link>
          ) : null}

          {/* 照傷害算的推薦（v0.92 使用者選 1A）：主推卡下面多一張，自己載技能表、裝備表；攻略還在載就等它 */}
          {profile.job > 0 ? <CalcPickCard job={profile.job} level={profile.level} home={data} guides={guides} guideStatus={guideStatus} /> : null}

          {/* 換職業或等級時重新掛載，「還有 N 個任務」的展開狀態不帶到別的角色 */}
          <TodoList key={`${profile.job}:${profile.level}`} items={plan.todo} routable={data.routable} maps={data.maps} questNames={questNames} />

          {stageGuide ? (
            <SkillStrip guide={stageGuide} job={stage} level={profile.level} prefer={branchName} known={earlierJobLevels(stage, code => guides.get(code), branchName)} leftover={jobTier(stage) === 3 ? null : data.common.spLeftover} />
          ) : null}
          {stage && !stageGuide && guideStatus === "failed" ? (
            <p className="rounded-xl bg-[color:var(--gold-wash)] px-3 py-2 text-[13px]">技能點法讀取失敗，重新整理一次試試。上面的練功圖跟任務不受影響。</p>
          ) : null}

          {/* 能力值點多少、拿哪把武器、衝什麼卷：只講你這個等級；自己載 gear.json，載不到只影響這張卡 */}
          <GearCard job={stage} level={profile.level} maps={data.maps} routable={data.routable} />

          {plan.longRun.length ? (
            // 換職業或等級時重新掛載：展開狀態不帶到別的角色（跟先解同一招）。key 加前綴：跟同一層的先解（TodoList）撞 key 的話，
            // 換等級時 React 會把先解重複畫一份
            <LongRun key={`longrun:${profile.job}:${profile.level}`} job={profile.job} level={profile.level} entries={plan.longRun} monsterIndex={plan.monsterIndex} />
          ) : null}

          <section aria-label="升級路線" className="space-y-2.5 pt-2">
            <div className="flex items-baseline justify-between px-1">
              <h2 className="text-[16px] font-black">升級路線</h2>
              <span className="text-[12px] ink-faint">點開每一段看練功、技能、必解、先存</span>
            </div>
            <RouteTimeline
              key={`${profile.job}:${bandOf(bands, profile.level).from}`}
              job={profile.job}
              prefer={branchName}
              guideStatus={guideStatus}
              level={profile.level}
              bands={bands}
              guides={guides}
              quests={data.quests}
              monsters={data.monsters}
              monsterIndex={plan.monsterIndex}
              maps={data.maps}
              training={data.training.filter(row => !isIslandMap(row.m))}
              common={data.common}
              effective={effective!}
              pick={guideLoading ? undefined : plan.pick}
              canGo={canGo}
            />
          </section>

          <p className="px-1 pt-2 text-[12px] leading-relaxed ink-faint">
            遊戲資料：版本 {data.meta.gameVersion ?? "—"}（{dataSyncedText(data.meta).slice(0, 10) || "—"}）；
            點法、練功點與必解任務整理自巴哈姆特、波波攻略島、楓錄等玩家攻略（{data.common.researchedAt}{data.common.updatedAt ? `，${data.common.updatedAt} 依改版更新` : ""}），玩家攻略每一條都附出處；標「遊戲資料」的是照遊戲資料推算。
            想看全部地圖或任務，去
            <Link href="/db" className="mx-1 font-bold text-[color:var(--sky)]">查資料</Link>。
          </p>
        </>
      ) : null}
    </div>
  );
}

/**
 * 首頁的入口清單（v1.97 照候選圖 A-home：一張卡多列、列之間 1px 線、右邊箭頭）。
 * 最上面是現在進行中的活動攻略（v3.40：讀攻略文的活動起訖，最多 2 個、快結束的排前面，沒有進行中的就不出現；
 * v1.19～v3.39 這個位置只有萬聖節，寫死在程式裡，活動換了就沒入口）。手機導覽列放不下活動，從這裡進。
 * 未來視導覽列之外首頁也放一張（v1.68 使用者選 A）、公會徽章本來是輪播下面那行字。名字變怪物（v2.44）接在公會徽章後面。
 * 活動那幾列第一格照建置時間畫（跟伺服器畫的一樣），進來後才照現在的時間換：只有兩次部署中間剛好有活動開始或結束，列數才會變。
 * 存過角色的人硬重新整理時，上面的大標收起來、讀取區塊換成角色列，會把清單往上推（首頁跳一下）：還沒讀到本機角色（pending）時
 * 先藏著（只等讀本機角色，不等路線），第一次來的人第一眼照樣看得到；藏著的元素不算位移。
 */
function HomeLinks({ pending, events, builtAt }: { pending: boolean; events: readonly EventLink[]; builtAt: number }) {
  const now = useNowAfterMount(builtAt);
  const links: Array<{ href: string; title: string; hint: string; guild?: true }> = [
    ...ongoingEvents(events, now).map(event => ({ href: event.href, title: event.name, hint: `${eventLabel(event, now)} · ${event.hint}` })),
    { href: "/future", title: "未來視", hint: "下一版大概何時開、現在該先囤什麼" },
    { href: "/plan/guild", title: "做公會徽章", hint: "拼圖案、配顏色，下載照遊戲位置", guild: true },
    { href: "/plan/rename", title: "名字變怪物", hint: "簽個名看你是哪隻怪" },
  ];
  return (
    <nav aria-label="其他入口" className={`divide-y divide-[color:var(--paper-edge)] overflow-hidden rounded-[var(--radius-card)] glass${pending ? " [[data-profile=saved]_&]:invisible" : ""}`}>
      {links.map(link => (
        <Link
          key={link.href}
          href={link.href}
          onClick={link.guild ? () => track("avatar_showcase_click", { target: "guild" }) : undefined}
          className="tap-safe flex items-center justify-between gap-3 px-4 py-3 text-sm font-bold hover:bg-[color:var(--paper-deep)]"
        >
          <span>
            {link.title}
            <span className="block text-[13px] font-medium ink-soft">{link.hint}</span>
          </span>
          <ChevronRight size={16} className="shrink-0 ink-faint" />
        </Link>
      ))}
    </nav>
  );
}

/**
 * 長線，有空再刷：預設收起，只列標題跟幾項，點開才列出來——首頁短一點、手機少捲幾下。
 * 展開記在這一筆瀏覽紀錄上（visit-state）：重新整理、按返回照舊；換職業或等級由上一層換一個新元件，重新收起。
 */
function LongRun({ job, level, entries, monsterIndex }: {
  job: number; level: number; entries: ReturnType<typeof longRunNow>; monsterIndex: Map<number, Monster>;
}) {
  const [open, setOpen] = useVisitState(`home:longrun:${job}:${level}`, false);
  return (
    <section aria-label="長線，有空再刷" className="rounded-[var(--radius-card)] glass wood-frame p-3.5 sm:p-4">
      <h2 className="text-[15px] font-black">
        <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} className="flex w-full items-center gap-2 text-left">
          <span className="min-w-0 flex-1">
            長線，有空再刷
            <span className="ml-1.5 text-[12px] font-bold ink-faint">{entries.length} 項</span>
          </span>
          <SourceTag kind="data" />
          <ChevronDown size={16} className={`shrink-0 ink-faint transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      {open ? (
        <ul className="mt-2.5 space-y-2">
          {entries.map(entry => {
            const dropper = entry.droppers.map(id => monsterIndex.get(id)).find(Boolean);
            return (
              <li key={`${entry.kind}:${entry.id}`} className="flex items-center gap-2.5 text-[13px]">
                {dropper ? <Sprite src={monsterImage(dropper.id)} size={34} /> : <Sprite src={itemImage(entry.id)} size={28} />}
                <span className="min-w-0 flex-1 leading-snug">
                  <b>{entry.kind === "kill" ? `打${entry.n}` : entry.n}</b> 累計 {formatNumber(entry.c)} {entry.kind === "kill" ? "隻" : "個"}
                  <span className="block text-[12px] ink-soft">
                    {entry.quests.length} 個任務共 {formatNumber(entry.exp)} 經驗
                    {entry.kind === "item" && dropper ? ` · ${dropper.n} 會掉` : ""}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
