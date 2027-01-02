"use client";

import Image from "next/image";
import Link from "@/components/PageLink";
import { useLayoutEffect, useRef, useState } from "react";
import { RouteIcon } from "@/components/Icons";
import { GoButton } from "@/components/PlanShell";
import { mapName, minimapImage, monsterImage, npcImage } from "@/lib/data";
import { formatNumber, levelRange } from "@/lib/format";
import { beyondPlanned, jobOption } from "@/lib/jobs";
import { advanceTitle, altPrefix, canGo, ceilingText, pqClosedText, type MainPick, type TrainOption } from "@/lib/now-plan";
import { isPqKey } from "@/lib/pq-command/keys";
import { LEVEL_CAP } from "@/lib/profile";
import { boatText } from "@/lib/route";
import type { GuidePq, MapRecord, Monster } from "@/lib/types";
import { useVisitState } from "@/lib/visit-state";
import { BeyondPlannedNote, Chip, SourceTag, Sprite } from "./bits";

type Common = {
  level: number;
  jobName: string;
  maps: Record<string, MapRecord>;
  monsters: Map<number, Monster>;
  routable: Set<number>;
  /** 組隊任務剛過遊戲上限（pqJustClosed）；練功圖卡多寫一行 */
  pqClosed?: { pq: GuidePq; maxLv: number };
};

/** 攻略檔還在載入時先放骨架：不先給一張遊戲資料的圖、過一下又換成攻略圖 */
export function NowCardSkeleton({ label }: { label: string }) {
  return (
    <article aria-label="現在去這裡" aria-busy="true" className="overflow-hidden rounded-[var(--radius-card)] glass wood-frame">
      <div className="relative h-36 w-full animate-pulse bg-[color:var(--paper-deep)]">
        <span className="absolute left-3 top-3 rounded-md bg-[color:var(--maple)] px-2.5 py-1 text-[12px] font-black text-[color:var(--on-accent)] shadow">{label}</span>
      </div>
      <div className="space-y-2.5 p-3.5">
        <div className="h-6 w-1/2 animate-pulse rounded-lg bg-[color:var(--paper-deep)]" />
        <div className="h-4 w-3/4 animate-pulse rounded-lg bg-[color:var(--paper-deep)]" />
        <p className="text-[12px] ink-faint">讀取玩家攻略中…</p>
      </div>
    </article>
  );
}

/** 主推大卡：最上面只講「現在去哪」。 */
export function NowCard({ pick, ...common }: Common & { pick: MainPick }) {
  if (pick.kind === "advance") return <AdvanceCard pick={pick} {...common} />;
  if (pick.kind === "pq") return <PqCard pick={pick} {...common} />;
  return <MapCard pick={pick} {...common} />;
}

function Hero({ map, maps, mobs, label }: { map?: number; maps: Record<string, MapRecord>; mobs: Array<[number, number]>; label: string }) {
  const record = map !== undefined ? maps[String(map)] : undefined;
  return (
    <div className="relative">
      {map !== undefined && record?.mm ? (
        // 首頁第一屏最大張的圖：不延遲、優先抓（預設是捲到才載，畫面都畫好了圖還沒來）
        <Image src={minimapImage(map)} alt="" width={750} height={288} unoptimized loading="eager" fetchPriority="high" className="h-36 w-full object-cover [image-rendering:pixelated]" />
      ) : (
        <div className="h-20 w-full bg-[color:var(--paper-deep)]" />
      )}
      <span className="absolute left-3 top-3 rounded-md bg-[color:var(--maple)] px-2.5 py-1 text-[12px] font-black text-[color:var(--on-accent)] shadow">{label}</span>
      {mobs.length ? (
        <span className="absolute bottom-2 right-3 flex gap-1">
          {mobs.slice(0, 2).map(([id]) => (
            <span key={id} className="grid size-14 place-items-center rounded-xl bg-white/85 shadow">
              <Sprite src={monsterImage(id)} size={48} />
            </span>
          ))}
        </span>
      ) : null}
    </div>
  );
}

function mobLine(option: TrainOption, monsters: Map<number, Monster>): string {
  return option.mobs
    .slice(0, 2)
    .map(([id, count]) => {
      const monster = monsters.get(id);
      return monster ? `${monster.n} Lv${monster.lv ?? "?"}×${count}` : "";
    })
    .filter(Boolean)
    .join("、");
}

/**
 * 攻略理由（卡上寫「為什麼是這張」）：先顯示兩行，比兩行長才給「展開／收起」。
 * 長不長要等排版後才量得到（寬度不同斷行就不同），所以用 ResizeObserver 跟著版面重量；
 * 第一次在畫面畫出來之前就量（useLayoutEffect），「展開」不會晚一格才冒出來、把下面往下推。
 */
function GuideReason({ map, text }: { map: number; text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  // 展開記在這一筆瀏覽紀錄上（lib/visit-state）：重新整理、按返回時首頁一樣長，才捲得回同一段
  const [open, setOpen] = useVisitState(`home:reason:${map}`, false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || open) return;
    const measure = () => setLong(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, open]);
  return (
    <div className="mt-1.5">
      <p ref={ref} className={`text-[13px] leading-relaxed ink-soft ${open ? "" : "line-clamp-2"}`}>{text}</p>
      {long || open ? (
        <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} className="text-[12px] font-bold text-[color:var(--sky)]">
          {open ? "收起" : "展開"}
        </button>
      ) : null}
    </div>
  );
}

function AltLine({ alt, prefix }: { alt?: TrainOption; prefix: string }) {
  if (!alt) return null;
  return (
    <p className="text-center text-[13px]">
      <span className="ink-faint">{prefix}</span>
      <b>{alt.title}</b>
    </p>
  );
}

function MapCard({ pick, level, jobName, maps, monsters, pqClosed }: Common & { pick: Extract<MainPick, { kind: "map" }> }) {
  const { option, alt, ceiling } = pick;
  const record = maps[String(option.map)];
  return (
    <article aria-label="現在去這裡" className="overflow-hidden rounded-[var(--radius-card)] glass wood-frame">
      <Hero map={option.map} maps={maps} mobs={option.mobs} label={`Lv.${level} ${jobName}・現在去這裡`} />
      <div className="space-y-2.5 p-3.5">
        <div>
          <h2 className="text-[22px] font-black leading-tight">
            {option.title}
          </h2>
          <p className="text-[13px] ink-soft">{[record?.st, mobLine(option, monsters)].filter(Boolean).join("・")}</p>
          {option.source === "guide" && option.guide?.why ? <GuideReason key={option.map} map={option.map} text={option.guide.why} /> : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {option.fit.note ? <Chip tone="maple">{jobName}專屬：{option.fit.note}</Chip> : null}
          {option.fit.warn ? <Chip tone="gold">{option.fit.warn}</Chip> : null}
          {option.party ? <Chip tone="sky">組隊</Chip> : null}
          {option.source === "guide" ? <SourceTag kind="guide" verified={option.guide?.v} /> : <SourceTag kind="data" />}
        </div>
        <p className="text-[12px] ink-soft">
          {option.row ? `清一輪 ${formatNumber(option.row.exp1)} 經驗・${option.row.sp} 隻怪` : null}
          {option.row && option.hops ? "・" : null}
          {option.hops && option.town
            ? `從${mapName(maps, option.town)}走 ${option.hops} 張圖${option.boat ? `（${boatText(option.town, maps)}）` : ""}`
            : null}
          {option.source === "data" ? <span className="block ink-faint">照遊戲資料排，還沒有玩家實測</span> : null}
        </p>
        {/* 從城鎮走得到才給帶我去（跟 /go 同一個條件），不然點進去只會看到找不到起點 */}
        {canGo(option) ? (
          <Link href={`/go?to=${option.map}`} className="tap-safe flex w-full items-center justify-center gap-1.5 rounded-md bg-[color:var(--maple)] text-[15px] font-black text-[color:var(--on-accent)] shadow-sm">
            <RouteIcon size={17} />
            帶我去 {option.title}
          </Link>
        ) : null}
        {alt ? <AltLine alt={alt} prefix={altPrefix(option, alt)} /> : null}
        {/* 組隊任務剛過遊戲上限（狂戰士 31 等）：說一聲為什麼主推不再是組隊任務 */}
        {pqClosed ? <p className="rounded-lg bg-[color:var(--paper-deep)] px-2.5 py-1.5 text-[12px]">{pqClosedText(pqClosed)}</p> : null}
        {ceiling ? <p className="rounded-lg bg-[color:var(--gold-wash)] px-2.5 py-1.5 text-[12px]">{ceilingText(ceiling, beyondPlanned(level))}</p> : null}
        {/* 滿等（用戶 10/06 定的寫法）：只說到了上限，不提經驗 */}
        {level === LEVEL_CAP ? <p className="rounded-lg bg-[color:var(--paper-deep)] px-2.5 py-1.5 text-[12px]">你已經到目前的等級上限 Lv.{LEVEL_CAP}</p> : null}
        {/* Lv.121 以上：練功攻略只排到 120，照實說，不讓人以為這張圖是替他排的 */}
        {beyondPlanned(level) ? <BeyondPlannedNote kind="train" /> : null}
      </div>
    </article>
  );
}

function PqCard({ pick, level, jobName, maps, routable }: Common & { pick: Extract<MainPick, { kind: "pq" }> }) {
  const { pq, window, alt } = pick;
  // 範圍可能來自一轉的攻略（俠盜 30 等用盜賊的範圍），寫攻略那個職業的名字
  const writer = jobOption(pick.job)?.name ?? jobName;
  return (
    <article aria-label="現在去這裡" className="overflow-hidden rounded-[var(--radius-card)] glass wood-frame">
      <Hero map={pq.entrance} maps={maps} mobs={[]} label={`Lv.${level} ${jobName}・現在去這裡`} />
      <div className="space-y-2.5 p-3.5">
        <div>
          <h2 className="text-[22px] font-black leading-tight">{pq.name}</h2>
          <p className="text-[13px] ink-soft">{writer}玩家推薦 {levelRange(window[0], window[1])} 打這個，入口在{mapName(maps, pq.entrance)}</p>
          {pq.why ? <p className="mt-1 text-[13px] leading-relaxed">{pq.why}</p> : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip tone="sky">組隊</Chip>
          <SourceTag kind="guide" />
        </div>
        <span className={pq.guide ? "grid grid-cols-[1fr_auto] gap-2" : "grid grid-cols-1"}>
          {routable.has(pq.entrance) ? (
            <Link href={`/go?to=${pq.entrance}`} className="tap-safe flex items-center justify-center gap-1.5 rounded-md bg-[color:var(--maple)] text-[15px] font-black text-[color:var(--on-accent)] shadow-sm">
              <RouteIcon size={17} />
              帶我去入口
            </Link>
          ) : <span />}
          {pq.guide ? (
            <Link href={pq.guide} className="tap-safe flex items-center justify-center rounded-md border border-[color:var(--sky)] px-4 text-[14px] font-bold text-[color:var(--sky)]">
              看打法
            </Link>
          ) : null}
        </span>
        {isPqKey(pq.key) ? (
          <Link href={`/plan/pq?pq=${pq.key}`} className="block w-fit text-[13px] font-bold text-[color:var(--sky)] underline decoration-[color:var(--ink-faint)] underline-offset-4">
            當隊長？打開組隊指揮，一關一關照著喊
          </Link>
        ) : null}
        <AltLine alt={alt} prefix="人多時：" />
      </div>
    </article>
  );
}

function AdvanceCard({ pick, level, maps, routable }: Common & { pick: Extract<MainPick, { kind: "advance" }> }) {
  const title = advanceTitle(level);
  return (
    <article aria-label={title.replace(/^Lv\.\d+・/, "")} className="rounded-[var(--radius-card)] glass wood-frame p-3.5">
      <h2 className="text-[20px] font-black">{title}</h2>
      <p className="mb-2.5 text-[13px] ink-soft">法師 8 等、其他職業 10 等就能轉。去找想轉的職業的教官：</p>
      <ul className="space-y-2">
        {pick.instructors.map(entry => (
          <li key={entry.job} className="flex items-center gap-2.5">
            <span className="grid size-11 shrink-0 place-items-end overflow-hidden rounded-xl bg-[color:var(--paper-deep)]">
              <Sprite src={npcImage(entry.npcId)} size={44} />
            </span>
            <span className="min-w-0 flex-1 text-[14px] leading-snug">
              <b>{entry.line}</b>
              <span className="ml-1 text-[12px] ink-soft">{entry.level} 等・找{entry.npcName}（{mapName(maps, entry.map)}）</span>
            </span>
            {routable.has(entry.map) && level >= entry.level ? <GoButton to={entry.map} label="去" /> : null}
          </li>
        ))}
      </ul>
    </article>
  );
}
