/**
 * 練功場的遊戲規則（純函式，不碰 DOM）：固定 1/60 秒一步、亂數用種子，同樣的種子跟按鍵一定得到同樣的結果。
 * 傷害、出手間隔、下數、一次打幾隻全部從 ArenaConfig 來（config.ts 用傷害計算機的 computeGroup 組好）。
 * 走多快、跳多高、打多遠、多久重生是手感設定，不是遊戲數據（設計文件 2026-12-22-arena-design.md）。
 */
import type { Range } from "../damage";

export type Terrain = {
  /** 地板 [左, 右, 高度]，y 往下變大 */
  lines: Array<[number, number, number]>;
  spawns: Array<[number, number]>;
  left: number;
  right: number;
  /** 繩子、梯子 [x, 上端, 下端] */
  ropes?: Array<[number, number, number]>;
};
export type HitSpec = { hit: Range; crit: Range | null };
/** 一招的數值 */
export type Attack = HitSpec & {
  /** 打中的機率 0～1；沒給＝每下都中（玩家沒填命中） */
  hitRate?: number;
  critRate: number;
  /** 一招打幾下、出一招幾毫秒 */
  hits: number;
  ms: number;
  maxTargets: number;
  /** 打多遠；around＝左右都打（「周圍」的招）；ranged＝會飛過去的 */
  reach: number;
  around: boolean;
  ranged: boolean;
  /** 群體治癒：範圍內 n 隻時每隻的傷害（第 0 格＝1 隻）；別的招 null */
  byCount: HitSpec[] | null;
  /** 炸彈箭：第一隻以外吃的傷害；別的招 null */
  splash: Range | null;
};
export type ArenaConfig = Attack & {
  /** 第二招；沒設就沒有 */
  alt?: Attack | null;
  /** half＝身體半寬：大隻的怪碰到邊就算打到 */
  mob: { hp: number; exp: number; speed: number; half: number };
};
export type Input = { left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean; attack: boolean; attack2: boolean };
export const NO_INPUT: Input = { left: false, right: false, up: false, down: false, jump: false, attack: false, attack2: false };

export const STEP = 1 / 60;
export const ROUND_SECONDS = 60;
export const RESPAWN_SECONDS = 5;
export const MAX_MOBS = 15;
export const HURT_SECONDS = 1.5;
export const DIE_SECONDS = 0.6;
/** 隔多久沒再打死一隻，連殺就斷 */
export const COMBO_SECONDS = 6;
const CLIMB = 110;
const WALK = 125;
const GRAVITY = 2000;
const JUMP = Math.sqrt(2 * GRAVITY * 80);
const FALL_MAX = 670;
const REACH_Y = 60;
/** 一次畫面最多補幾步：分頁切走再回來時間差很大，不能一口氣跑完 */
const MAX_CATCH_UP = 5;

export type Mob = {
  id: number;
  x: number;
  y: number;
  dir: 1 | -1;
  hp: number;
  /** 被打停住、追人、換方向還剩幾秒 */
  stun: number;
  chase: number;
  turn: number;
  /** 死了多久（活著 null）；到 RESPAWN_SECONDS 就在別處重生 */
  dead: number | null;
  line: number;
  /** 重生過幾次：飛在路上的傷害只算原本那一隻 */
  life: number;
};
export type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  /** 站在哪條地板；null＝在空中 */
  line: number | null;
  /** 抓著第幾條繩子；null＝沒抓 */
  rope: number | null;
  /** 從平台落下時先不算這條地板 */
  drop: number | null;
  /** 這一招還剩幾秒、一共幾秒 */
  attack: number;
  /** 出的是第幾招（0＝第一招、1＝第二招）、什麼時候出的（特效照這個畫） */
  move: 0 | 1;
  castAt: number;
  /** 被彈開不能動、無敵還剩幾秒 */
  stun: number;
  safe: number;
  /** 剛放手，幾秒內不再抓繩子（不然按著上跳開，下一格又抓回去） */
  noGrab: number;
  walking: boolean;
};
type Pending = { at: number; mob: number; life: number; spec: HitSpec; order: number; cast: number; move: 0 | 1 };
export type Pop = { x: number; y: number; value: number; crit: boolean; miss: boolean; at: number; order: number };
export type Shot = { x: number; y: number; tx: number; ty: number; from: number; to: number; move: 0 | 1 };
/** 打在怪身上的特效 */
export type Spark = { x: number; y: number; dir: 1 | -1; at: number; move: 0 | 1 };
export type Sound = "swing" | "hit" | "crit" | "miss" | "kill" | "jump";
export type Stats = { damage: number; kills: number; exp: number; best: number; casts: number; landed: number; missed: number; streak: number };
export type World = {
  cfg: ArenaConfig;
  terrain: Terrain;
  seed: number;
  t: number;
  left: number;
  over: boolean;
  player: Player;
  mobs: Mob[];
  pending: Pending[];
  pops: Pop[];
  shots: Shot[];
  sparks: Spark[];
  /** 這幾步發生了什麼聲音：畫面那邊放完就清掉 */
  sounds: Sound[];
  combo: { count: number; until: number };
  stats: Stats;
  held: { jump: boolean; attack2: boolean };
  /** 第二招按了但上一招還沒收完：到這個時間以前收完就接著出 */
  queued: number;
  /** 還沒湊滿一步的時間 */
  rest: number;
};

/** mulberry32：狀態就是一個整數，放在 world 裡 */
function random(world: World): number {
  world.seed = (world.seed + 0x6d2b79f5) | 0;
  let n = Math.imul(world.seed ^ (world.seed >>> 15), 1 | world.seed);
  n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}
const between = (world: World, range: Range) => range.min + Math.floor(random(world) * (range.max - range.min + 1));

const lineUnder = (terrain: Terrain, x: number, y: number) => terrain.lines.findIndex(line => line[2] === y && x >= line[0] && x <= line[1]);

function placeMob(world: World, mob: Mob, awayFrom: number | null): void {
  const { spawns } = world.terrain;
  const taken = (spot: [number, number]) => world.mobs.some(other => other !== mob && other.dead === null && other.y === spot[1] && Math.abs(other.x - spot[0]) < 60);
  const far = awayFrom === null ? spawns : spawns.filter(spot => Math.abs(spot[0] - awayFrom) >= 300);
  const free = far.filter(spot => !taken(spot));
  const list = free.length ? free : far.length ? far : spawns;
  const [x, y] = list[Math.min(list.length - 1, Math.floor(random(world) * list.length))];
  Object.assign(mob, { x, y, hp: world.cfg.mob.hp, dir: random(world) < 0.5 ? -1 : 1, stun: 0, chase: 0, turn: 1 + random(world) * 3, dead: null, line: lineUnder(world.terrain, x, y), life: mob.life + 1 });
}

export function createWorld(cfg: ArenaConfig, terrain: Terrain, seed: number, start: { x: number; y: number }): World {
  const world: World = {
    cfg, terrain, seed: seed | 0, t: 0, left: ROUND_SECONDS, over: false,
    player: { x: start.x, y: start.y, vx: 0, vy: 0, dir: 1, line: lineUnder(terrain, start.x, start.y), rope: null, drop: null, attack: 0, move: 0, castAt: -9, stun: 0, safe: HURT_SECONDS, noGrab: 0, walking: false },
    mobs: [], pending: [], pops: [], shots: [], sparks: [], sounds: [], combo: { count: 0, until: 0 },
    stats: { damage: 0, kills: 0, exp: 0, best: 0, casts: 0, landed: 0, missed: 0, streak: 0 },
    held: { jump: false, attack2: false }, queued: 0, rest: 0,
  };
  if (world.player.line === -1) world.player.line = null;
  for (let id = 0; id < Math.min(MAX_MOBS, terrain.spawns.length); id++) {
    const mob: Mob = { id, x: 0, y: 0, dir: 1, hp: 0, stun: 0, chase: 0, turn: 0, dead: 0, line: 0, life: 0 };
    placeMob(world, mob, null);
    world.mobs.push(mob);
  }
  return world;
}

/** 這一刻出手會打到哪幾隻：近的先；單體只打面前最近的一隻 */
export function targetsOf(world: World, cfg: Attack = world.cfg): Mob[] {
  const { player } = world;
  const { half } = world.cfg.mob;
  return world.mobs
    .filter(mob => {
      if (mob.dead !== null || Math.abs(mob.y - player.y) > REACH_Y) return false;
      const ahead = (mob.x - player.x) * player.dir;
      return cfg.around ? Math.abs(ahead) <= cfg.reach + half : ahead >= -half && ahead <= cfg.reach + half;
    })
    .sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x) || a.id - b.id)
    .slice(0, cfg.maxTargets);
}

const attackOf = (world: World, move: 0 | 1): Attack => (move === 1 && world.cfg.alt ? world.cfg.alt : world.cfg);

function cast(world: World, move: 0 | 1): void {
  const { player } = world;
  const cfg = attackOf(world, move);
  player.move = move;
  player.castAt = world.t;
  world.sounds.push("swing");
  const seconds = cfg.ms / 1000;
  // 上一招多走的零頭（不到一步）算進這一招，平均下來跟計算機的出手時間一樣
  player.attack += seconds;
  world.stats.casts++;
  const mark = world.stats.casts;
  const targets = targetsOf(world, cfg);
  const release = world.t + seconds * 0.4;
  const spec: HitSpec = cfg.byCount?.[Math.min(targets.length, cfg.byCount.length) - 1] ?? cfg;
  targets.forEach((mob, index) => {
    const travel = cfg.ranged ? Math.abs(mob.x - player.x) / 1200 : 0;
    const used: HitSpec = index > 0 && cfg.splash ? { hit: cfg.splash, crit: null } : spec;
    for (let order = 0; order < cfg.hits; order++) world.pending.push({ at: release + travel + order * 0.07, mob: mob.id, life: mob.life, spec: used, order, cast: mark, move });
  });
  if (!cfg.ranged) return;
  // 沒打到也看得到東西飛出去
  const aim = targets.length && !cfg.around ? targets : targets.length ? [] : [null];
  for (const mob of aim) {
    const tx = mob ? mob.x : player.x + player.dir * cfg.reach;
    const travel = Math.abs(tx - player.x) / 1200;
    for (let order = 0; order < cfg.hits; order++) {
      world.shots.push({ x: player.x + player.dir * 20, y: player.y - 30 + order * 6, tx, ty: (mob ? mob.y : player.y) - 24 + order * 4, from: release + order * 0.07, to: release + travel + order * 0.07, move });
    }
  }
}

const landedCast = new WeakMap<World, number>();

function land(world: World): void {
  const ready = world.pending.filter(entry => entry.at <= world.t);
  if (!ready.length) return;
  world.pending = world.pending.filter(entry => entry.at > world.t);
  for (const entry of ready) {
    const mob = world.mobs[entry.mob];
    // 這一隻先被打死了：剩下幾下落空
    if (mob.dead !== null || mob.life !== entry.life) continue;
    const attack = attackOf(world, entry.move);
    if (landedCast.get(world) !== entry.cast) {
      landedCast.set(world, entry.cast);
      world.stats.landed++;
    }
    if (attack.hitRate !== undefined && attack.hitRate < 1 && random(world) >= attack.hitRate) {
      world.pops.push({ x: mob.x, y: mob.y, value: 0, crit: false, miss: true, at: world.t, order: entry.order });
      world.sounds.push("miss");
      world.stats.missed++;
      mob.chase = 3;
      continue;
    }
    const crit = entry.spec.crit !== null && random(world) < attack.critRate;
    const value = between(world, crit ? entry.spec.crit! : entry.spec.hit);
    world.pops.push({ x: mob.x, y: mob.y, value, crit, miss: false, at: world.t, order: entry.order });
    world.sparks.push({ x: mob.x, y: mob.y, dir: mob.x >= world.player.x ? 1 : -1, at: world.t, move: entry.move });
    world.sounds.push(crit ? "crit" : "hit");
    world.stats.damage += Math.min(value, mob.hp);
    world.stats.best = Math.max(world.stats.best, value);
    mob.hp = Math.max(0, mob.hp - value);
    if (mob.hp === 0) {
      mob.dead = 0;
      world.stats.kills++;
      world.stats.exp += world.cfg.mob.exp;
      world.combo = { count: world.t <= world.combo.until ? world.combo.count + 1 : 1, until: world.t + COMBO_SECONDS };
      world.stats.streak = Math.max(world.stats.streak, world.combo.count);
      world.sounds.push("kill");
      continue;
    }
    const push = mob.x >= world.player.x ? 1 : -1;
    const [from, to] = edges(world.terrain, mob.line);
    if (entry.order === 0) mob.x = Math.min(to, Math.max(from, mob.x + push * 20));
    mob.stun = 0.4;
    mob.chase = 3;
  }
}

/** 站在這裡按上抓得到第幾條繩子（手搆得到就算）；沒有回 -1 */
export function ropeNear(world: World): number {
  const { player } = world;
  return (world.terrain.ropes ?? []).findIndex(([x, top, bottom]) => Math.abs(player.x - x) <= 16 && player.y > top + 14 && player.y - 52 <= bottom);
}

/** 抓著繩子：上下爬、跳＋左右放手；爬到頂站上平台，爬到底掉下去 */
function climb(world: World, input: Input, pressed: boolean): void {
  const { player, terrain } = world;
  const [x, top, bottom] = terrain.ropes![player.rope!];
  const side = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (pressed && side) {
    Object.assign(player, { rope: null, noGrab: 0.35, vx: side * WALK, vy: -JUMP * 0.55, dir: side });
    world.sounds.push("jump");
    return;
  }
  const way = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  Object.assign(player, { x, vx: 0, vy: 0, walking: way !== 0, y: Math.min(bottom, player.y + way * CLIMB * STEP) });
  if (way < 0 && player.y <= top + 2) {
    const line = terrain.lines.findIndex(entry => Math.abs(entry[2] - top) <= 30 && x >= entry[0] && x <= entry[1]);
    if (line === -1) player.y = top + 2;
    else Object.assign(player, { rope: null, line, y: terrain.lines[line][2] });
  } else if (way > 0 && player.y >= bottom) player.rope = null;
}

function movePlayer(world: World, input: Input): void {
  const { player, terrain } = world;
  player.attack = Math.max(-STEP, player.attack - STEP);
  player.stun = Math.max(0, player.stun - STEP);
  player.safe = Math.max(0, player.safe - STEP);
  player.noGrab = Math.max(0, player.noGrab - STEP);
  const grounded = player.line !== null;
  const free = player.stun === 0;
  const want = free ? (input.right ? 1 : 0) - (input.left ? 1 : 0) : 0;
  const busy = player.attack > 0;
  if (free) {
    if (want && !busy) player.dir = want as 1 | -1;
    // 站著出手時不能走；跳在空中出手照原本的方向飄
    if (grounded) player.vx = busy ? 0 : want * WALK;
    else if (want && !busy) player.vx = Math.max(-WALK, Math.min(WALK, player.vx + want * WALK * STEP * 4));
  }
  player.walking = grounded && player.vx !== 0 && free;
  const pressed = input.jump && !world.held.jump;
  world.held.jump = input.jump;
  if (input.attack2 && !world.held.attack2) world.queued = world.t + 1;
  world.held.attack2 = input.attack2;
  if (player.rope !== null) {
    climb(world, input, pressed);
    return;
  }
  if (free && !busy && player.noGrab === 0 && terrain.ropes) {
    // 按上：抓身邊的繩子；站在平台上按下（沒按跳）：往下爬
    const grab = input.up ? ropeNear(world) : input.down && !input.jump && grounded ? terrain.ropes.findIndex(([x, top, bottom]) => Math.abs(player.x - x) <= 16 && Math.abs(player.y - top) <= 30 && bottom > player.y + 40) : -1;
    if (grab >= 0) {
      const [x, top, bottom] = terrain.ropes[grab];
      Object.assign(player, { rope: grab, line: null, drop: null, x, vx: 0, vy: 0, y: Math.min(bottom, Math.max(top + 4, player.y)) });
      return;
    }
  }
  if ((pressed || (input.jump && grounded)) && grounded && free && !busy) {
    if (input.down && terrain.lines.some(line => line[2] > player.y && player.x >= line[0] && player.x <= line[1])) {
      player.drop = player.line;
      player.vy = 60;
    } else {
      player.vy = -JUMP;
      world.sounds.push("jump");
    }
    player.line = null;
  }
  if (player.attack <= 0 && free) {
    // 按著攻擊連打時點一下第二招也要出得來
    if (world.cfg.alt && (input.attack2 || world.queued > world.t)) {
      world.queued = 0;
      cast(world, 1);
    } else if (input.attack) cast(world, 0);
  }

  player.x = Math.min(terrain.right, Math.max(terrain.left, player.x + player.vx * STEP));
  if (player.line !== null) {
    const line = terrain.lines[player.line];
    if (player.x < line[0] || player.x > line[1]) {
      // 走到邊：同高度有接著的地板就接過去，沒有就掉下去
      const next = lineUnder(terrain, player.x, player.y);
      player.line = next === -1 ? null : next;
      if (next === -1) player.vy = 0;
    }
    return;
  }
  const before = player.y;
  player.vy = Math.min(FALL_MAX, player.vy + GRAVITY * STEP);
  player.y += player.vy * STEP;
  if (player.vy <= 0) return;
  let landing: number | null = null;
  terrain.lines.forEach((line, index) => {
    if (index === player.drop || player.x < line[0] || player.x > line[1] || line[2] < before || line[2] > player.y) return;
    if (landing === null || line[2] < terrain.lines[landing][2]) landing = index;
  });
  if (landing === null) return;
  player.y = terrain.lines[landing][2];
  player.line = landing;
  player.vy = 0;
  player.drop = null;
}

/** 怪在這條地板能走到哪：不走到玩家到不了的地方 */
const edges = (terrain: Terrain, line: number): [number, number] => [Math.max(terrain.lines[line][0], terrain.left) + 15, Math.min(terrain.lines[line][1], terrain.right) - 15];

function moveMobs(world: World): void {
  const { player, terrain, cfg } = world;
  for (const mob of world.mobs) {
    if (mob.dead !== null) {
      mob.dead += STEP;
      if (mob.dead >= RESPAWN_SECONDS) placeMob(world, mob, player.x);
      continue;
    }
    if (mob.stun > 0) {
      mob.stun -= STEP;
      continue;
    }
    mob.turn -= STEP;
    if (mob.chase > 0) {
      mob.chase -= STEP;
      if (Math.abs(player.x - mob.x) > 8) mob.dir = player.x > mob.x ? 1 : -1;
    } else if (mob.turn <= 0) {
      mob.dir = random(world) < 0.5 ? -1 : 1;
      mob.turn = 2 + random(world) * 3;
    }
    const [from, to] = edges(terrain, mob.line);
    mob.x += mob.dir * cfg.mob.speed * STEP;
    if (mob.chase > 0) mob.x = Math.min(to, Math.max(from, mob.x)); // 追到平台邊就站在邊上看著你
    else if (mob.x < from || mob.x > to) {
      mob.x = Math.min(to, Math.max(from, mob.x));
      mob.dir = mob.dir === 1 ? -1 : 1;
    }
    if (player.safe === 0 && Math.abs(mob.x - player.x) < 10 + cfg.mob.half * 0.8 && Math.abs(mob.y - player.y) < 36) {
      // 被碰到：彈開、不扣血（怪打人的公式沒驗證過，不編血量）
      player.vx = (player.x >= mob.x ? 1 : -1) * WALK;
      player.vy = -260;
      player.line = null;
      player.rope = null;
      player.stun = 0.3;
      player.safe = HURT_SECONDS;
    }
  }
}

/** 往前一步（1/60 秒）；時間到就不再動 */
export function step(world: World, input: Input): void {
  if (world.over) return;
  world.t += STEP;
  world.left = Math.max(0, ROUND_SECONDS - world.t);
  movePlayer(world, input);
  moveMobs(world);
  land(world);
  if (world.pops.length) world.pops = world.pops.filter(pop => world.t - pop.at < 1);
  if (world.sparks.length) world.sparks = world.sparks.filter(spark => world.t - spark.at < 1.5);
  if (world.shots.length) world.shots = world.shots.filter(shot => world.t < shot.to);
  if (world.t >= ROUND_SECONDS - STEP / 2) {
    world.left = 0;
    world.over = true;
  }
}

/** 照真的過了多久往前（一次最多補 5 步）；回這次走了幾步 */
export function advance(world: World, input: Input, seconds: number): number {
  world.rest += Math.max(0, seconds);
  let steps = 0;
  while (world.rest >= STEP && steps < MAX_CATCH_UP) {
    step(world, input);
    world.rest -= STEP;
    steps++;
  }
  if (steps === MAX_CATCH_UP) world.rest = 0;
  return steps;
}
