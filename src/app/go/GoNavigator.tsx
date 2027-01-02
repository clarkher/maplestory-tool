"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertIcon, BoatIcon, ChevronDown, ChevronRight, PinIcon, RouteIcon } from "@/components/Icons";
import { MapPicker } from "@/components/MapPicker";
import { DoorView } from "@/components/go/DoorView";
import { PixelMinimap } from "@/components/PixelMinimap";
import { EmptyBlock, LoadingBlock } from "@/components/PlanShell";
import {
  loadAtlasIndex, loadGoDoors, loadGraph, loadMapRenders, loadMaps, loadNearestTown, mapName, minimapImage, peekAtlasIndex, peekGoDoors, peekGraph,
  peekMapRenders, peekMaps, peekNearestTown,
} from "@/lib/data";
import { mapRenderImage } from "@/lib/asset-paths";
import { exitSide, pickDoor, type GoDoors } from "@/lib/go-view";
/** 玩家上次自己選的起點（目的地本身是城鎮時拿來當預設起點） */
import { GO_START_KEY as START_KEY } from "@/lib/go-start";
import { normalizeJob } from "@/lib/jobs";
import { NO_ENTRY_HINT, NO_ENTRY_TITLE, exitSentence, npcLevelNote, npcSentence, npcWarp, portalDirection, unsureDoor, unsureSentence } from "@/lib/portal-text";
import { useProfile } from "@/lib/profile";
import {
  MAIN_TOWNS, VICTORIA_PORT, crossAreaText, findRoute, goNoteText, goStart, isAirshipArea, suggestStart, townChips, townsTitle, victoriaReach, type GoNote, type RouteStep,
  type StartChoice,
} from "@/lib/route";
import type { AtlasIndex, MapRecord, PortalEdge } from "@/lib/types";
import { useVisitState } from "@/lib/visit-state";

/** 圖上圈門要的兩份資料；載不到時兩個都是空的（每段照舊只有文字） */
type DoorData = { doors: GoDoors; renders: Record<string, string> };
const NO_DOORS: DoorData = { doors: {}, renders: {} };

function readRememberedStart(): number | null {
  try {
    const value = Number(localStorage.getItem(START_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function rememberStart(mapId: number) {
  try {
    localStorage.setItem(START_KEY, String(mapId));
  } catch {
    // 停用本機儲存時照樣能用，只是下次不會記得
  }
}

export function GoNavigator() {
  const router = useRouter();
  const params = useSearchParams();
  const target = Number(params.get("to")) || null;
  const forcedStart = Number(params.get("from")) || null;

  // 這次瀏覽載過的地圖資料直接拿：站內換頁進來第一個畫面就是路線，不先畫「載入地圖資料…」
  const [maps, setMaps] = useState<Record<string, MapRecord> | null>(peekMaps);
  const [graph, setGraph] = useState<Record<string, PortalEdge[]> | null>(peekGraph);
  const [nearestTown, setNearestTown] = useState<Record<string, [number, number]> | null>(peekNearestTown);
  const [error, setError] = useState<string | null>(null);
  // 每段圖上圈出要走的門（v2.10）：門的位置、哪些圖有地圖畫面。跟路線一起載，路線第一次畫出來就有圖、不會後來才長高；
  // 載不到不算錯（當成都沒有，每段退回純文字＋小地圖）
  const [doorData, setDoorData] = useState<DoorData | null>(() => {
    const doors = peekGoDoors();
    const renders = peekMapRenders();
    return doors && renders ? { doors, renders } : null;
  });
  // 有地圖頁的圖：目的地有頁才在「到了」旁邊放「看這張圖」。載到前不放（一行短字，放進來不會換行、不推動版面），也不擋路線
  const [atlasIndex, setAtlasIndex] = useState<AtlasIndex | null>(peekAtlasIndex);
  // 上次自己選的起點也一開始就讀，不會先排一條路再換掉（這頁用了網址參數，只在瀏覽器上畫，讀得到本機儲存）
  const [remembered, setRemembered] = useState<number | null>(readRememberedStart);

  useEffect(() => {
    if (maps && graph && nearestTown && doorData) return;
    const doorsLoad = Promise.all([loadGoDoors(), loadMapRenders()]).then(([doors, renders]) => ({ doors, renders }), () => NO_DOORS);
    Promise.all([loadMaps(), loadGraph(), loadNearestTown(), doorsLoad])
      .then(([mapData, graphData, townData, doors]) => {
        setMaps(mapData);
        setGraph(graphData);
        setNearestTown(townData);
        setDoorData(doors);
      })
      .catch(loadError => setError(String(loadError.message ?? loadError)));
  }, []);
  useEffect(() => {
    if (atlasIndex) return;
    // 載不到就不放「看這張圖」，不算錯
    loadAtlasIndex().then(setAtlasIndex, () => {});
  }, []);

  // 初心者不管幾等都可能還在楓之島（看本機存的角色）：沒自己選起點時從船靠岸的維多利亞港出發，路線上面先說要搭船（route.ts goStart）
  const { profile, loaded } = useProfile();
  const novice = loaded && profile.level > 0 && normalizeJob(profile.job) === 0;

  // 自己選的起點（網址的 from）照用；沒選就用最近的城鎮，目的地本身是城鎮時改用上次選的起點，都不行就先問；初心者見上
  const decided = useMemo<{ choice: StartChoice; notes: GoNote[] } | null>(() => {
    if (!target) return forcedStart ? { choice: { kind: "start", map: forcedStart }, notes: [] } : null;
    if (!graph || !maps || !nearestTown) return null;
    return goStart({
      target,
      // 沒有名字的圖（未開放）不能當起點，網址帶了也不算
      picked: forcedStart && maps[String(forcedStart)]?.zh ? forcedStart : null,
      suggested: suggestStart(graph, maps, nearestTown, target),
      remembered,
      novice,
      reaches: from => findRoute(graph, from, target).ok,
      reach: victoriaReach(graph),
    });
  }, [forcedStart, graph, maps, nearestTown, target, remembered, novice]);
  const choice = decided?.choice ?? null;
  const notes = decided?.notes ?? [];
  const start = choice?.kind === "start" ? choice.map : null;
  // 問起點時的城鎮捷徑：維多利亞島的主要城鎮先排、走得到目的地的才給（目的地本身、跟它同名的不給）
  const askTowns = useMemo(
    () => (choice?.kind === "ask" && maps && graph && target ? townChips(maps, graph, target, { first: MAIN_TOWNS, exceptTarget: true }) : []),
    [choice, maps, graph, target],
  );

  const plan = useMemo(() => {
    if (!graph || !target || !start) return null;
    return findRoute(graph, start, target);
  }, [graph, start, target]);

  const setParam = useCallback(
    (key: string, value: number | null) => {
      const next = new URLSearchParams(params.toString());
      if (value === null) next.delete(key);
      else next.set(key, String(value));
      router.replace(`/go?${next.toString()}`);
    },
    [params, router],
  );

  /** 玩家自己選起點：記下來，下次目的地是城鎮時就從這裡出發。沒有名字的圖（未開放）不能當起點 */
  const pickStart = useCallback(
    (mapId: number) => {
      if (!maps?.[String(mapId)]?.zh) return;
      rememberStart(mapId);
      setRemembered(mapId);
      setParam("from", mapId);
    },
    [maps, setParam],
  );

  // 角色也要讀到（初心者的起點不一樣），不然會先排一條路再換掉
  const ready = Boolean(maps && graph && nearestTown && doorData) && loaded;

  return (
    <div className="space-y-5 py-3 sm:py-6">
      <nav aria-label="麵包屑" className="flex items-center gap-1 text-sm ink-faint">
        <Link href="/" className="hover:text-[color:var(--maple)]">我的路線</Link>
        <ChevronRight size={13} />
        <span className="text-[color:var(--ink-soft)]">地圖導航</span>
      </nav>

      <header>
        <h1 className="text-[26px] font-black tracking-tight sm:text-[32px]">地圖導航</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed ink-soft">
          一段一段告訴你走哪個傳送門。出發點不對就自己改。
        </p>
      </header>

      {error ? (
        <EmptyBlock title="資料載入失敗" hint={error} />
      ) : !ready ? (
        <LoadingBlock label="載入地圖資料…" />
      ) : (
        <>
          <div className="grid gap-3 rounded-[var(--radius-card)] glass wood-frame p-3.5 sm:grid-cols-2 sm:p-4">
            <MapPicker
              label="從哪裡出發"
              value={start}
              maps={maps!}
              onSelect={pickStart}
              placeholder={choice?.kind === "ask" ? "輸入地圖名稱" : "預設是最近的城鎮"}
              linkMonster
            />
            <MapPicker
              label="要去哪裡"
              value={target}
              maps={maps!}
              onSelect={mapId => setParam("to", mapId)}
              placeholder="輸入地圖名稱"
              linkMonster
            />
          </div>

          {!target ? (
            <EmptyBlock title="先選一個目的地" hint="或從練功、任務、打寶的結果直接按「帶我去」。" />
          ) : maps![String(target)]?.ne && start !== target ? (
            <EmptyBlock title={`${mapName(maps!, target)}：${NO_ENTRY_TITLE}`} hint={NO_ENTRY_HINT} />
          ) : choice?.kind === "ask" ? (
            <section className="space-y-3">
              {/* 跨區那句這時講的是目的地（黃金海灘本身跟維多利亞島之間沒有傳送門） */}
              <GoNotes notes={notes} from={mapName(maps!, target)} airship={isAirshipArea(target, maps!)} />
              {/* 城鎮捷徑：按了就是自己選的起點（記下來、不再提島上的事）。一顆都給不出來、上面又已經說了怎麼過去時，
                  不放空的問句（上面的「從哪裡出發」照樣可以自己選） */}
              {askTowns.length || !notes.length ? (
                <div className="rounded-[var(--radius-card)] border border-dashed border-[color:var(--paper-edge)] px-4 py-6 text-center">
                  <p className="font-bold">你現在在哪個城鎮？選好就幫你排路線。</p>
                  <TownChips towns={askTowns} maps={maps!} onPick={pickStart} className="mt-3 justify-center" />
                </div>
              ) : null}
            </section>
          ) : !start ? (
            <EmptyBlock
              title="找不到可以走過去的起點"
              hint="這張圖在客戶端資料裡沒有連到任何城鎮，可能是活動地圖或副本。"
            />
          ) : plan?.ok ? (
            <RouteList steps={plan.steps} maps={maps!} hops={plan.hops} graph={graph!} notes={notes} atlasIndex={atlasIndex} doorData={doorData!} />
          ) : plan && plan.reason === "different-area" ? (
            <CrossAreaNotice
              maps={maps!}
              graph={graph!}
              from={start}
              to={target}
              novice={novice}
              onPickStart={pickStart}
            />
          ) : (
            <EmptyBlock title="算不出路線" hint="兩張圖之間沒有傳送門相連。" />
          )}
        </>
      )}
    </div>
  );
}

/** 路線上面要自己搭船的那段（route.ts goStart）；我們沒有船班資料，只照實說、不編路線。from：起點的名字（跨區那句用） */
function GoNotes({ notes, from, airship = false, className = "" }: { notes: GoNote[]; from: string; airship?: boolean; className?: string }) {
  if (!notes.length) return null;
  return (
    <div className={`flex items-start gap-2.5 rounded-xl bg-[color:var(--gold-wash)] px-3.5 py-2.5 ${className}`}>
      <BoatIcon size={18} className="mt-0.5 shrink-0 text-[color:var(--gold)]" />
      <div className="space-y-1">
        {notes.map(note => (
          <p key={note} className="text-sm font-bold leading-relaxed">{goNoteText(note, from, airship)}</p>
        ))}
      </div>
    </div>
  );
}

function RouteList({
  steps,
  maps,
  hops,
  graph,
  notes,
  atlasIndex,
  doorData,
}: {
  steps: RouteStep[];
  maps: Record<string, MapRecord>;
  hops: number;
  graph: Record<string, PortalEdge[]>;
  notes: GoNote[];
  atlasIndex: AtlasIndex | null;
  doorData: DoorData;
}) {
  return (
    <section aria-label="路線">
      <GoNotes notes={notes} from={mapName(maps, steps[0]?.map)} airship={steps[0] !== undefined && isAirshipArea(steps[0].map, maps)} className="mb-3" />
      <div className="mb-3 flex items-center gap-2 rounded-xl bg-[color:var(--leaf-wash)] px-3.5 py-2.5">
        <RouteIcon size={18} className="shrink-0 text-[color:var(--leaf)]" />
        <p className="text-sm font-bold">
          {hops === 0 ? "你已經在目的地了" : `共 ${hops} 段，經過 ${steps.length} 張圖`}
        </p>
      </div>

      <ol className="space-y-2">
        {steps.map((step, index) => (
          <RouteCard
            key={`${step.map}-${index}`}
            step={step}
            index={index}
            total={steps.length}
            maps={maps}
            graph={graph}
            previous={steps[index - 1]?.map}
            next={steps[index + 1]}
            atlasIndex={atlasIndex}
            doorData={doorData}
          />
        ))}
      </ol>
    </section>
  );
}

function RouteCard({
  step,
  index,
  total,
  maps,
  graph,
  previous,
  next,
  atlasIndex,
  doorData,
}: {
  step: RouteStep;
  index: number;
  total: number;
  maps: Record<string, MapRecord>;
  graph: Record<string, PortalEdge[]>;
  /** 上一張圖（進來的位置用） */
  previous?: number;
  /** 下一步：它的 via／x／y 是「這張圖」要走的那個傳送門 */
  next?: RouteStep;
  atlasIndex: AtlasIndex | null;
  doorData: DoorData;
}) {
  // 小地圖展開記在這一筆瀏覽紀錄上（lib/visit-state）：重新整理、按返回時路線一樣長，才捲得回同一段（跟 React key 同一組）
  const [open, setOpen] = useVisitState(`go:map:${step.map}-${index}`, false);
  const record = maps[String(step.map)];
  const name = mapName(maps, step.map);
  const isStart = index === 0;
  const isEnd = index === total - 1;
  const unnamed = !record?.zh;
  const nextName = next ? (maps[String(next.map)]?.zh ? mapName(maps, next.map) : "一條小通道") : "";
  // 靠 NPC 傳送的那一步（冰雪峽谷Ⅱ的傑夫）寫找誰說話，不寫傳送門、圖上也不圈
  const warp = next ? npcWarp(next.via) : null;
  // 這張圖要走的門：go-doors.json 有位置、又有地圖畫面才畫圖；進來的位置＝通往上一張圖的門
  const { doors, renders } = doorData;
  const entry = previous !== undefined ? pickDoor(doors, step.map, previous) : null;
  // 台服沒寫通到哪的門：不圈、不講方向
  const unsure = next ? unsureDoor(next.via) : false;
  const exit = next && !warp && !unsure ? pickDoor(doors, step.map, next.map, entry) : null;
  const render = renders[String(step.map)];
  const bounds = doors[String(step.map)]?.b;
  const figure = exit && bounds && render !== undefined ? { exit, bounds, src: `${mapRenderImage(step.map)}?v=${render}` } : null;
  // 方向：有圖就照圈的位置在整張圖的哪一邊（跟角落小圖一致；門名是舊版資料的，up00 在台服可能畫在最下面，不看）；
  // 沒圖才照門名、它在這張圖所有傳送門（NPC 站的位置不算）裡的位置猜
  let direction: string | null = null;
  if (figure) {
    direction = exitSide(figure.bounds, figure.exit, Object.values(doors[String(step.map)]?.d ?? {}).flat());
  } else if (next && !warp && !unsure) {
    const siblings = (graph[String(step.map)] ?? []).filter(([, via]) => !npcWarp(via)).map(([, , px, py]) => [px, py] as [number, number]);
    direction = portalDirection(next.via, next.x, next.y, siblings);
  }
  // 目的地有地圖頁：接在「到了」（起點就是目的地時接在「出發點」）後面
  const mapPage = isEnd && atlasIndex?.maps.includes(step.map) ? (
    <Link href={`/db/maps/${step.map}`} className="ml-2 text-[13px] font-bold ink-soft underline decoration-[color:var(--ink-faint)] underline-offset-4 hover:text-[color:var(--maple)]">
      看這張圖
    </Link>
  ) : null;

  return (
    <li className="overflow-hidden rounded-[var(--radius-card)] glass wood-frame">
      <div className="flex items-start gap-3 p-3.5">
        <div className="flex shrink-0 flex-col items-center">
          <span
            className="grid size-8 place-items-center rounded-full text-sm font-black tabular-nums"
            style={{
              backgroundColor: isEnd ? "var(--maple)" : isStart ? "var(--leaf)" : "var(--paper-deep)",
              color: isEnd || isStart ? "var(--on-accent)" : "var(--ink-soft)",
            }}
          >
            {isEnd ? <PinIcon size={16} /> : index + 1}
          </span>
          {!isEnd ? <span className="mt-1 h-full min-h-6 w-px bg-[color:var(--paper-edge)]" /> : null}
        </div>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[17px] font-black leading-tight">{unnamed ? "一條小通道（遊戲裡沒有名字）" : name}</span>
            {record?.st ? <span className="text-xs ink-faint">{record.st}</span> : null}
          </p>

          {isStart ? <p className="mt-0.5 text-sm font-bold text-[color:var(--leaf)]">出發點{mapPage}</p> : null}
          {isEnd && !isStart ? (
            <p className="mt-0.5 text-sm font-bold text-[color:var(--maple)]">到了{mapPage}</p>
          ) : null}
          {next ? (
            <>
              <p className="mt-0.5 text-[15px] font-bold" data-go-say>
                {warp ? npcSentence(warp, nextName) : unsure ? unsureSentence(nextName) : exitSentence(direction, nextName, Boolean(figure))}
              </p>
              {warp && next.minLevel !== undefined ? <p className="mt-0.5 text-sm ink-soft">{npcLevelNote(warp.npc, next.minLevel)}</p> : null}
            </>
          ) : null}

          {!figure && record?.mm ? (
            <>
              <button
                type="button"
                onClick={() => setOpen(value => !value)}
                className="tap-safe mt-1 inline-flex items-center gap-1 text-[13px] font-bold ink-soft hover:text-[color:var(--maple)]"
                aria-expanded={open}
              >
                {open ? "收起小地圖" : "看小地圖"}
                <ChevronDown size={14} className={open ? "rotate-180 transition-transform" : "transition-transform"} />
              </button>
              {open ? (
                <figure className="mt-2 overflow-hidden rounded-xl border border-[color:var(--paper-edge)] bg-[color:var(--paper)] p-2">
                  <PixelMinimap src={minimapImage(step.map)} alt={unnamed ? "小通道 小地圖" : `${name} 小地圖`} />
                </figure>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
      {/* 圖放在編號那一欄外面、吃滿卡片寬（手機上多 50px 寬，門看得更清楚） */}
      {figure ? (
        <div className="px-3.5 pb-3.5">
          <DoorView src={figure.src} bounds={figure.bounds} exit={figure.exit} entry={entry} mapName={name} nextName={nextName} />
        </div>
      ) : null}
    </li>
  );
}

/** 「從 X 出發」的城鎮按鈕（跨區、問起點時共用）；按了就是玩家自己選的起點 */
function TownChips({
  towns,
  maps,
  onPick,
  className = "",
}: {
  towns: number[];
  maps: Record<string, MapRecord>;
  onPick: (mapId: number) => void;
  className?: string;
}) {
  if (!towns.length) return null;
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {towns.map(mapId => (
        <li key={mapId}>
          <button
            type="button"
            onClick={() => onPick(mapId)}
            className="tap-safe rounded-md bg-[color:var(--paper-deep)] px-3 py-1.5 text-sm font-bold transition-colors hover:bg-[color:var(--maple-wash)] hover:text-[color:var(--maple)]"
          >
            從 {mapName(maps, mapId)} 出發
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * 走不到就照實說，並列出走得到目的地的城鎮（真的城鎮才列：民宅、沒有名字的圖不算；初心者把維多利亞港排第一）。
 * 楓之谷跨大陸本來就要搭船或計程車，那一段不是傳送門，我們不假裝算得出來；從楓之島出發的那段是搭船；
 * 目的地在楓之島、起點不在時只說兩邊沒有傳送門（離開楓之島就回不去，不叫人搭車）。
 */
function CrossAreaNotice({
  maps,
  graph,
  from,
  to,
  novice,
  onPickStart,
}: {
  maps: Record<string, MapRecord>;
  graph: Record<string, PortalEdge[]>;
  from: number;
  to: number;
  novice: boolean;
  onPickStart: (mapId: number) => void;
}) {
  const towns = townChips(maps, graph, to, { first: novice ? [VICTORIA_PORT] : [] });

  return (
    <section className="space-y-3">
      <div className="flex items-start gap-2.5 rounded-[var(--radius-card)] bg-[color:var(--gold-wash)] p-3.5">
        <BoatIcon size={20} className="mt-0.5 shrink-0 text-[color:var(--gold)]" />
        <div className="min-w-0 text-sm leading-relaxed">
          <p className="font-bold">
            {mapName(maps, from)} 走不到 {mapName(maps, to)}
          </p>
          {/* 目的地在楓之島、起點不在：只說沒有傳送門，不叫人搭車（route.ts crossAreaText） */}
          <p className="mt-1 ink-soft">{crossAreaText(from, to, { from: isAirshipArea(from, maps), to: isAirshipArea(to, maps) })}</p>
        </div>
      </div>

      {towns.length ? (
        <div className="rounded-[var(--radius-card)] glass wood-frame p-3.5">
          <p className="mb-2 text-sm font-bold">{townsTitle(maps, towns)}</p>
          <TownChips towns={towns} maps={maps} onPick={onPickStart} />
        </div>
      ) : (
        <div className="flex items-start gap-2 rounded-[var(--radius-card)] glass p-3.5 text-sm ink-soft">
          <AlertIcon size={17} className="mt-0.5 shrink-0" />
          <p>目標區域在資料裡找不到城鎮，可能是副本或活動地圖。</p>
        </div>
      )}
    </section>
  );
}
