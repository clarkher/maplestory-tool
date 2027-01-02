/** 練功場的畫法：把 world.ts 算好的狀態畫到 canvas，不改狀態。 */
import { DIE_SECONDS, type Attack, type Terrain, type World } from "@/lib/arena/world";

export type Sheet = { img: CanvasImageSource; w: number; h: number; ax: number; ay: number; acts: Record<string, [number, number]> };
export type MobSheet = Sheet & { top: number };
export type Fx = "star" | "arrow" | "magic" | "slash" | "ring";
/** 技能特效圖（scripts/arena-fx.mjs）：出手、打中、飛出去的，各自一排；沒有的就用下面簡單畫的 */
export type FxAct = { y: number; w: number; h: number; ax: number; ay: number; ms: number[] };
export type FxInfo = Partial<Record<"effect" | "hit" | "ball", FxAct>> & { v?: string };
export type Move = { fx: Fx; img: HTMLImageElement | null; info: FxInfo };
export type Assets = { map: HTMLImageElement; origin: [number, number]; mapSize: [number, number]; hero: Sheet; mob: MobSheet; ammo: HTMLImageElement | null; moves: [Move, Move] };
export type Camera = { x: number; y: number };
/** width、height 是畫面 CSS 像素；cover 是右邊（電腦）或下面（手機）被面板蓋掉的寬高；scale 是遊戲放大幾倍 */
export type View = { width: number; height: number; scale: number; coverRight: number; coverBottom: number };

export const scaleFor = (width: number, height: number) => (width < 640 ? Math.max(0.8, Math.min(0.88, height / 640)) : Math.max(0.8, Math.min(1.6, height / 560)));

/** 鏡頭左上角（世界座標）：角色放中間，不照到地圖外面；follow＝這一格追多少（1＝直接到位） */
export function moveCamera(camera: Camera, player: { x: number; y: number; dir: 1 | -1 }, view: View, map: { origin: [number, number]; size: [number, number]; terrain: Terrain }, follow: number): void {
  const w = (view.width - view.coverRight) / view.scale;
  const h = (view.height - view.coverBottom) / view.scale;
  const [ox, oy] = map.origin;
  const left = map.terrain.left - 40;
  const right = map.terrain.right + 40;
  const bottom = Math.min(map.size[1] - oy, 455 + (view.width < 768 ? 200 : 105));
  // 手機窄：往面對的方向多看 70，遠距離職業打中的怪才在畫面裡
  const ahead = view.width < 640 ? player.dir * 70 : 0;
  const x = right - left <= w ? (left + right - w) / 2 : Math.min(right - w, Math.max(left, player.x + ahead - w / 2));
  const y = Math.min(bottom - h, player.y - h * 0.62);
  camera.x += (x - camera.x) * (ahead ? follow * 0.6 + (follow === 1 ? 0.4 : 0) : follow);
  camera.y += (y - camera.y) * follow;
}

function frame(ctx: CanvasRenderingContext2D, sheet: Sheet, index: number, x: number, y: number, dir: 1 | -1): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (dir === -1) ctx.scale(-1, 1);
  ctx.drawImage(sheet.img, index * sheet.w, 0, sheet.w, sheet.h, -sheet.ax, -sheet.ay, sheet.w, sheet.h);
  ctx.restore();
}
const loop = (act: [number, number], clock: number, seconds: number) => act[0] + (Math.floor(clock / seconds) % act[1]);

/** 特效播到第幾格；播完回 -1。span＝整段最長播幾秒（出招比特效快就播快一點） */
function fxFrame(act: FxAct, age: number, span: number): number {
  const total = act.ms.reduce((sum, ms) => sum + ms, 0) / 1000;
  let left = age * Math.max(1, total / span) * 1000;
  for (let i = 0; i < act.ms.length; i++) {
    left -= act.ms[i];
    if (left < 0) return i;
  }
  return -1;
}
function stamp(ctx: CanvasRenderingContext2D, img: HTMLImageElement, act: FxAct, index: number, x: number, y: number, dir: 1 | -1): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (dir === -1) ctx.scale(-1, 1);
  ctx.drawImage(img, index * act.w, act.y, act.w, act.h, -act.ax, -act.ay, act.w, act.h);
  ctx.restore();
}

function clouds(ctx: CanvasRenderingContext2D, view: View, camera: Camera): void {
  ctx.fillStyle = "rgb(255 255 255 / 0.55)";
  for (let i = 0; i < 7; i++) {
    const span = view.width + 400;
    const x = ((((i * 367 - camera.x * 0.12) % span) + span) % span) - 200;
    const y = 40 + ((i * 97) % Math.max(120, view.height * 0.4)) - camera.y * 0.04;
    for (const [dx, dy, r] of [[0, 0, 26], [28, -10, 32], [62, 0, 24], [30, 8, 30]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, r * 1.3, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function number(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, crit: boolean, alpha: number, miss = false): void {
  ctx.globalAlpha = alpha;
  ctx.font = `900 ${crit ? 34 : 27}px Inter, "PingFang TC", "Microsoft JhengHei", sans-serif`;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#fff";
  ctx.strokeText(text, x, y);
  const fill = ctx.createLinearGradient(0, y - 26, 0, y);
  fill.addColorStop(0, miss ? "#8b93a7" : crit ? "#ff5a8a" : "#ffb347");
  fill.addColorStop(1, miss ? "#4a5168" : crit ? "#c2185b" : "#f0651e");
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.globalAlpha = 1;
}

export function draw(ctx: CanvasRenderingContext2D, world: World, assets: Assets, view: View, camera: Camera, clock: number, ratio: number): void {
  const { player, cfg } = world;
  const attack: Attack = player.move === 1 && cfg.alt ? cfg.alt : cfg;
  const move = assets.moves[player.move];
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, view.height);
  sky.addColorStop(0, "#5fb6f2");
  sky.addColorStop(1, "#d8f1fd");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.width, view.height);
  clouds(ctx, view, camera);
  const k = ratio * view.scale;
  ctx.setTransform(k, 0, 0, k, Math.round(-camera.x * k), Math.round(-camera.y * k));
  ctx.imageSmoothingEnabled = k % 1 !== 0;
  ctx.drawImage(assets.map, -assets.origin[0], -assets.origin[1]);

  for (const mob of world.mobs) {
    const { acts } = assets.mob;
    if (mob.dead !== null) {
      // 初始就在等重生的（dead 很大）不畫
      if (mob.dead >= DIE_SECONDS || mob.life === 0) continue;
      const p = mob.dead / DIE_SECONDS;
      ctx.globalAlpha = Math.min(1, 2 - p * 2);
      frame(ctx, assets.mob, acts.die[0] + Math.min(acts.die[1] - 1, Math.floor(p * acts.die[1])), mob.x, mob.y, mob.dir);
      ctx.globalAlpha = 1;
      continue;
    }
    const index = mob.stun > 0 ? acts.hit[0] : world.t > 0 ? loop(acts.move, clock + mob.id * 0.3, 0.14) : loop(acts.stand, clock + mob.id * 0.3, 0.18);
    frame(ctx, assets.mob, index, mob.x, mob.y, mob.dir);
    if (mob.hp < cfg.mob.hp) {
      const top = mob.y - assets.mob.top - 12;
      ctx.fillStyle = "rgb(20 12 8 / 0.75)";
      ctx.fillRect(mob.x - 27, top, 54, 7);
      ctx.fillStyle = "#e4572e";
      ctx.fillRect(mob.x - 25, top + 2, Math.max(1, (50 * mob.hp) / cfg.mob.hp), 3);
    }
  }

  // 角色：出手 → 空中 → 走 → 站
  const { acts } = assets.hero;
  const p = player.attack > 0 ? 1 - player.attack / (attack.ms / 1000) : 0;
  const attacking = player.attack > 0;
  const stand = [0, 1, 2, 1][Math.floor(clock / 0.45) % 4];
  const index = player.rope !== null
    ? acts.climb ? (player.walking ? loop(acts.climb, clock, 0.2) : acts.climb[0]) : acts.jump[0]
    : attacking
    ? acts.attack[0] + Math.min(acts.attack[1] - 1, p < 0.25 ? 0 : p < 0.42 ? 1 : 2)
    : player.line === null ? acts.jump[0] : player.walking ? loop(acts.walk, clock, 0.13) : acts.stand[0] + Math.min(stand, acts.stand[1] - 1);
  // 被碰到之後閃一下；開場那 1.5 秒無敵不閃
  if (player.safe > 0 && world.t > 1.5 && Math.floor(clock * 14) % 2) ctx.globalAlpha = 0.45;
  frame(ctx, assets.hero, index, player.x, player.y, player.dir);
  ctx.globalAlpha = 1;

  const age = world.t - player.castAt;
  const cover = move.img ? move.info.effect : undefined;
  if (cover && age >= 0) {
    const at = fxFrame(cover, age, Math.max(0.3, attack.ms / 1000));
    if (at >= 0) stamp(ctx, move.img!, cover, at, player.x, player.y, player.dir);
  }
  if (attacking && !cover && move.fx === "slash" && p > 0.35 && p < 0.7) {
    const q = (p - 0.35) / 0.35;
    ctx.strokeStyle = `rgb(255 246 214 / ${0.9 * (1 - q)})`;
    ctx.lineWidth = 9 * (1 - q) + 2;
    ctx.beginPath();
    const middle = player.dir === 1 ? 0 : Math.PI;
    ctx.arc(player.x + player.dir * 12, player.y - 32, Math.min(attack.reach * 0.62, 78), middle - 1 + q * 0.7, middle + 0.5 + q * 0.7);
    ctx.stroke();
  }
  if (attacking && !cover && move.fx === "ring" && p > 0.3) {
    const q = (p - 0.3) / 0.7;
    ctx.strokeStyle = `rgb(255 214 102 / ${1 - q})`;
    ctx.lineWidth = 7 * (1 - q) + 1;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y - 14, attack.reach * q, 34 * q, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const shot of world.shots) {
    if (world.t < shot.from) continue;
    const q = (world.t - shot.from) / Math.max(0.01, shot.to - shot.from);
    const x = shot.x + (shot.tx - shot.x) * q;
    const y = shot.y + (shot.ty - shot.y) * q;
    const from = assets.moves[shot.move];
    const ball = from.img ? from.info.ball : undefined;
    if (ball) {
      stamp(ctx, from.img!, ball, Math.floor(clock / 0.08) % ball.ms.length, x, y, shot.tx >= shot.x ? 1 : -1);
      continue;
    }
    ctx.save();
    ctx.translate(x, y);
    if (from.fx === "star" && assets.ammo) {
      ctx.rotate(clock * 26);
      ctx.drawImage(assets.ammo, -13, -13, 26, 26);
    } else if (from.fx === "arrow") {
      ctx.rotate(Math.atan2(shot.ty - shot.y, shot.tx - shot.x));
      ctx.fillStyle = "#8a5a2b";
      ctx.fillRect(-20, -1.5, 32, 3);
      ctx.fillStyle = "#e9edf2";
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(10, -5);
      ctx.lineTo(10, 5);
      ctx.fill();
      ctx.fillStyle = "#e4572e";
      ctx.fillRect(-22, -4, 7, 8);
    } else {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 17);
      glow.addColorStop(0, "#fff");
      glow.addColorStop(0.45, "#8fd0ff");
      glow.addColorStop(1, "rgb(80 120 255 / 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const spark of world.sparks) {
    const { img, info } = assets.moves[spark.move];
    if (!img || !info.hit) continue;
    const at = fxFrame(info.hit, world.t - spark.at, 0.6);
    // 原點在圖的底部＝從地上冒出來的，對腳底；其他的對身體中間
    const ground = info.hit.ay > info.hit.h * 0.75;
    if (at >= 0) stamp(ctx, img, info.hit, at, spark.x, spark.y - (ground ? 0 : assets.mob.top / 2), spark.dir);
  }
  for (const pop of world.pops) {
    const age = world.t - pop.at;
    number(ctx, pop.miss ? "MISS" : pop.value.toLocaleString(), pop.x, pop.y - assets.mob.top - 18 - pop.order * 27 - age * 26, pop.crit, Math.min(1, (1 - age) * 2.5), pop.miss);
  }
}

/** 倒數的大字 */
export function drawCount(ctx: CanvasRenderingContext2D, view: View, text: string, ratio: number): void {
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.font = '900 96px Inter, "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 14;
  ctx.strokeStyle = "rgb(20 12 8 / 0.8)";
  ctx.strokeText(text, (view.width - view.coverRight) / 2, view.height * 0.4);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, (view.width - view.coverRight) / 2, view.height * 0.4);
}
