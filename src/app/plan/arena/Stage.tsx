"use client";

/**
 * 練功場的遊戲畫面：載圖、跑迴圈、收鍵盤與螢幕按鈕、畫分數。規則在 lib/arena/world.ts、畫法在 draw.ts。
 * phase：ready＝還沒開打（怪站著等）、run＝倒數 3 秒後打 60 秒、done＝打完停在最後一格。paused（開面板、切分頁）時整個停住。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import fxTable from "@/lib/arena/fx.gen.json";
import { loadImage } from "@/lib/arena/look";
import type { Effect } from "@/lib/arena/sound";
import { actionOf, type Keys } from "@/lib/arena/keys";
import map from "@/lib/arena/map.gen.json";
import { START, TERRAIN } from "@/lib/arena/terrain";
import { advance, createWorld, ropeNear, NO_INPUT, ROUND_SECONDS, type ArenaConfig, type Input, type Stats, type World } from "@/lib/arena/world";
import { draw, drawCount, moveCamera, scaleFor, type Assets, type Camera, type Fx, type FxInfo, type MobSheet, type Move, type Sheet, type View } from "./draw";
import { Pad } from "./Pad";

export type Phase = "ready" | "run" | "done";
type SheetInfo = Omit<Sheet, "img"> & { src: string };
const COUNT_SECONDS = 3;
const FX = fxTable as Record<string, FxInfo>;
const typing = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement;
const SHOT = { w: 480, h: 216 };

export function Stage({ cfg, hero, look, mob, ammoSrc, fx, fx2, skill, skill2, keys, play, wake, phase, round, paused, cover, onDone, children }: {
  cfg: ArenaConfig; hero: SheetInfo; look: Sheet | null; mob: SheetInfo & { top: number }; ammoSrc: string | null; keys: Keys;
  /** 第一招、第二招的畫法跟技能編號（0＝普通攻擊，沒有特效圖） */
  fx: Fx; fx2: Fx; skill: number; skill2: number;
  play: (effect: Effect) => void;
  /** 手機切出去再回來，要玩家按一下聲音才會再響 */
  wake: () => void;
  phase: Phase; round: number; paused: boolean;
  /** 面板開著：電腦蓋右邊、手機蓋下面 */
  cover: boolean;
  onDone: (stats: Stats, shot: string | null) => void;
  children?: React.ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<Input>({ ...NO_INPUT });
  const world = useRef<World | null>(null);
  const count = useRef(0);
  const told = useRef(false);
  const wantShot = useRef(false);
  const shot = useRef<HTMLCanvasElement | null>(null);
  const [images, setImages] = useState<{ map: HTMLImageElement; hero: Sheet; mob: MobSheet; ammo: HTMLImageElement | null } | null>(null);
  /** 技能特效圖：不擋開場，載到哪招就用哪招，沒載到先用簡單畫的 */
  const effects = useRef(new Map<number, HTMLImageElement>());
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [hud, setHud] = useState({ left: ROUND_SECONDS, damage: 0, kills: 0, exp: 0, combo: 0, rope: false });
  const [away, setAway] = useState(false);
  // 迴圈每一格都要讀最新的，不重開迴圈
  const live = useRef({ paused, cover, onDone, keys, phase, away, play });
  useEffect(() => {
    live.current = { paused, cover, onDone, keys, phase, away, play };
  });

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadImage(`/arena/map.webp?v=${map.v}`), loadImage(hero.src), loadImage(mob.src), ammoSrc ? loadImage(ammoSrc).catch(() => null) : null])
      .then(([mapImage, heroImage, mobImage, ammo]) => {
        if (cancelled) return;
        setFailed(false);
        setImages({ map: mapImage, hero: { ...hero, img: heroImage }, mob: { ...mob, img: mobImage }, ammo });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [hero, mob, ammoSrc, retry]);
  // 載失敗的下一場（round）再試一次
  useEffect(() => {
    for (const id of [skill, skill2]) {
      if (FX[id] && !effects.current.has(id)) loadImage(`/arena/fx-${id}.webp?v=${FX[id].v}`).then(image => effects.current.set(id, image), () => {});
    }
  }, [skill, skill2, round]);

  const running = phase === "run";
  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx || !images) return;
    const moves: [Move, Move] = [{ fx, img: null, info: FX[skill] ?? {} }, { fx: fx2, img: null, info: FX[skill2] ?? {} }];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shake = 0;
    const assets: Assets = { map: images.map, origin: [map.ox, map.oy], mapSize: [map.w, map.h], hero: look ?? images.hero, mob: images.mob, ammo: images.ammo, moves };
    // 換造型只換圖，不重開這一場：世界照 round 跟數值決定（下面那個 effect 建）
    const camera: Camera = { x: 0, y: 0 };
    let placed = false;
    let handle = 0;
    let before = performance.now();
    let clock = 0;
    let shownAt = 0;
    const loop = (now: number) => {
      handle = requestAnimationFrame(loop);
      const seconds = Math.min(0.25, (now - before) / 1000);
      before = now;
      const current = world.current;
      if (!current) return;
      const state = live.current;
      const box = element.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(box.width);
      const height = Math.round(box.height);
      if (!width || !height) return;
      if (element.width !== Math.round(width * ratio) || element.height !== Math.round(height * ratio)) {
        element.width = Math.round(width * ratio);
        element.height = Math.round(height * ratio);
        placed = false;
      }
      const side = width >= 768;
      const view: View = { width, height, scale: scaleFor(width, height), coverRight: state.cover && side ? 380 : 0, coverBottom: state.cover && !side ? height * 0.62 : 0 };
      const stopped = state.paused || state.away;
      if (!stopped) clock += seconds;
      if (!stopped && state.phase === "run" && !current.over) {
        if (count.current > 0) {
          const shown = Math.ceil(count.current);
          if (count.current === COUNT_SECONDS) state.play("count");
          count.current -= seconds;
          if (Math.ceil(count.current) !== shown && count.current > 0) state.play("count");
        }
        else {
          const best = current.stats.best;
          advance(current, input.current, seconds);
          if (current.stats.best > best) wantShot.current = true;
          for (const sound of current.sounds) {
            state.play(sound);
            if (sound === "crit" || sound === "kill") shake = 0.12;
          }
          current.sounds = [];
        }
      }
      moveCamera(camera, current.player, view, { origin: assets.origin, size: assets.mapSize, terrain: TERRAIN }, placed ? Math.min(1, seconds * 7) : 1);
      placed = true;
      moves[0].img = effects.current.get(skill) ?? null;
      moves[1].img = effects.current.get(skill2) ?? null;
      // 爆擊、打死那一下畫面抖一下（系統設定要少動畫的就不抖）
      shake = Math.max(0, shake - seconds);
      const jolt = shake > 0 && !calm ? Math.sin(clock * 90) * 4 * (shake / 0.12) : 0;
      draw(ctx, current, assets, view, jolt ? { x: camera.x, y: camera.y + jolt } : camera, clock, ratio);
      if (wantShot.current) {
        // 最痛那一下的畫面留給成績卡：先抄到小畫布，打完才轉成圖
        wantShot.current = false;
        const small = (shot.current ??= Object.assign(document.createElement("canvas"), { width: SHOT.w, height: SHOT.h }));
        const k = ratio * view.scale;
        // 角色跟最痛那個數字都要在框裡：框中心放兩邊中間，離得遠就框大一點
        const hit = current.pops.reduce((most, pop) => (pop.value > most.value ? pop : most), { x: current.player.x, y: current.player.y, value: 0 });
        // 上緣留到傷害數字（浮在怪頭上），下緣留到腳底再多一點：怪很高就框大一點
        const top = Math.min(hit.y - assets.mob.top, current.player.y - 60) - 105;
        const bottom = Math.max(hit.y, current.player.y) + 30;
        const w = Math.min(element.width, Math.max(SHOT.w * 0.9, Math.abs(hit.x - current.player.x) + 200, ((bottom - top) * SHOT.w) / SHOT.h) * k);
        const h = (w * SHOT.h) / SHOT.w;
        // 兩邊離太遠框不下：以數字為主
        const middle = (Math.abs(hit.x - current.player.x) + 120) * k > w ? hit.x : (current.player.x + hit.x) / 2;
        const x = Math.max(0, Math.min(element.width - w, (middle - camera.x) * k - w / 2));
        const y = Math.max(0, Math.min(element.height - h, ((top + bottom) / 2 - camera.y) * k - h / 2));
        small.getContext("2d")!.drawImage(element, x, y, w, h, 0, 0, SHOT.w, SHOT.h);
      }
      if (state.phase === "run" && count.current > 0) drawCount(ctx, view, String(Math.ceil(count.current)), ratio);
      if (now - shownAt > 100 || current.over) {
        shownAt = now;
        const next = { left: Math.ceil(current.left), damage: current.stats.damage, kills: current.stats.kills, exp: current.stats.exp, combo: current.t <= current.combo.until ? current.combo.count : 0, rope: current.player.rope !== null || ropeNear(current) >= 0 };
        setHud(old => (old.combo === next.combo && old.rope === next.rope && old.left === next.left && old.damage === next.damage && old.kills === next.kills ? old : next));
      }
      if (current.over && state.phase === "run" && !told.current) {
        told.current = true;
        state.play("finish");
        let url: string | null = null;
        try {
          url = shot.current?.toDataURL("image/webp", 0.85) ?? null;
        } catch {
          // 截圖失敗就不放圖，成績照樣出
        }
        state.onDone({ ...current.stats }, url);
      }
    };
    handle = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(handle);
  }, [images, look, fx, fx2, skill, skill2]);

  // 新的一場、改了數值：重開一個世界
  useEffect(() => {
    world.current = createWorld(cfg, TERRAIN, (Math.random() * 2 ** 31) | 0, START);
    count.current = COUNT_SECONDS;
    told.current = false;
    shot.current = null;
    input.current = { ...NO_INPUT };
  }, [cfg, round]);

  // 切走分頁、切到別的視窗：停住並放開所有按鍵（不然回來角色會自己一直走）
  useEffect(() => {
    if (!running) return;
    const leave = () => {
      input.current = { ...NO_INPUT };
      setAway(true);
    };
    const hidden = () => {
      if (document.hidden) leave();
    };
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", hidden);
      setAway(false);
    };
  }, [running]);
  useEffect(() => {
    input.current = { ...NO_INPUT };
  }, [paused]);

  useEffect(() => {
    if (!running || paused) return;
    const key = (event: KeyboardEvent) => {
      const { target } = event;
      // 放開鍵一定要收（不然按著走時點進輸入框，角色會一直走）
      if (event.type === "keydown" && typing(target)) return;
      const action = actionOf(live.current.keys, event.code);
      if (!action) return;
      // 方向鍵捲頁、Alt 叫出瀏覽器選單、空白鍵按到按鈕：都擋掉
      if (live.current.away) return;
      event.preventDefault();
      input.current[action] = event.type === "keydown";
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
    };
  }, [running, paused]);

  // 這一頁都擋 Alt＋左右（瀏覽器的上一頁、下一頁；左 Alt 預設是跳）；打完那一刻還按著的鍵不能按到成績卡的按鈕
  useEffect(() => {
    const guard = (event: KeyboardEvent) => {
      if (typing(event.target)) return;
      const back = event.altKey && (event.code === "ArrowLeft" || event.code === "ArrowRight");
      if (back || (event.repeat && live.current.phase === "done" && actionOf(live.current.keys, event.code))) event.preventDefault();
    };
    window.addEventListener("keydown", guard);
    return () => window.removeEventListener("keydown", guard);
  }, []);

  const onPad = useCallback((patch: Partial<Input>) => Object.assign(input.current, patch), []);
  return (
    <div className="relative h-[calc(100svh-var(--header-h))] min-h-[240px] w-full overflow-clip bg-[#8fd0f5]" data-arena-phase={phase} data-arena-rope={hud.rope}>
      <canvas ref={canvas} role="img" aria-label="練功場：操控角色打怪的畫面" className={`absolute inset-0 size-full ${running && !paused ? "touch-none" : ""}`} />
      <Hud left={hud.left} damage={hud.damage} kills={hud.kills} exp={hud.exp} />
      {running && hud.combo >= 2 ? <p data-combo className="pointer-events-none absolute left-3 top-[72px] rounded-lg bg-[color:var(--maple)] px-3 py-1 text-[17px] font-black tabular-nums text-[color:var(--on-accent)] sm:left-4 sm:top-[84px]">{hud.combo} 連殺</p> : null}
      {/* 還沒開打時畫面中間是開場卡片，這句只留給讀螢幕的；按了開始打地圖還沒到才寫出來 */}
      {!images && !failed ? <p role="status" className={running ? "absolute inset-x-0 top-1/2 text-center text-[15px] font-bold text-[#2a1b12]" : "sr-only"}>地圖載入中…</p> : null}
      {failed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <p role="alert" className="text-[15px] font-bold text-[#2a1b12]">圖沒有載到，網路可能斷了</p>
          <button type="button" className="rounded-md bg-[color:var(--maple)] px-5 py-2.5 text-[15px] font-black text-[color:var(--on-accent)]" onClick={() => setRetry(value => value + 1)}>再載一次</button>
        </div>
      ) : null}
      {running && !paused ? <Pad onInput={onPad} alt={!!cfg.alt} rope={hud.rope} /> : null}
      {running && away && !paused ? (
        <button type="button" autoFocus onClick={() => { wake(); setAway(false); }} className="absolute inset-0 flex items-center justify-center hud text-[20px] font-black">
          <span className="rounded-lg bg-[color:var(--maple)] px-6 py-3 text-[color:var(--on-accent)]">暫停中，按一下繼續打</span>
        </button>
      ) : null}
      {/* 開場卡片、右上角的按鈕、設定面板不等地圖；圖載失敗時收起來，不要蓋住「再載一次」 */}
      {failed ? null : children}
    </div>
  );
}

/** 左上角的分數列；資料還沒到的載入畫面（Arena.tsx 的 ArenaLoading）也畫這個，開打前的數字一樣 */
export function Hud({ left, damage, kills, exp }: { left: number; damage: number; kills: number; exp: number }) {
  const cells: Array<[string, string, string]> = [["剩下", String(left), "秒"], ["總傷害", damage.toLocaleString(), ""], ["打死", String(kills), "隻"], ["經驗", exp.toLocaleString(), ""]];
  return (
    <dl className="absolute left-3 top-3 flex gap-3.5 rounded-lg hud px-3 py-2 sm:left-4 sm:top-4 sm:gap-5 sm:px-4">
      {cells.map(([name, value, unit]) => (
        <div key={name} className={name === "總傷害" ? "hidden min-[420px]:block" : undefined}>
          <dt className="text-[11px] font-bold opacity-85">{name}</dt>
          <dd className="text-[19px] font-black leading-tight tabular-nums sm:text-[22px]" data-hud={name}>{value}{unit ? <span className="ml-0.5 text-[12px]">{unit}</span> : null}</dd>
        </div>
      ))}
    </dl>
  );
}
