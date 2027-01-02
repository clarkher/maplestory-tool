// 練功場（/plan/arena，v3.21）的圖：地圖、地板、十幾隻怪、每種武器的預設造型，從 maplestory.io 抓下來存進 repo，玩的時候不跟它要。
// 用法：node scripts/arena-assets.mjs <暫存資料夾>      （抓過的放暫存資料夾，重跑只補缺的；整趟約 1～2 分鐘）
// 輸出：public/arena/map.webp、public/arena/mob-<id>.webp、public/arena/hero-<造型>-<武器種類>.webp、src/lib/arena/map.gen.json、src/lib/arena/sprites.gen.json
// 角色動作超出格數時 maplestory.io 會繞回第一格，所以抓 6 格、跟第 0 格像素一樣就停。圖一律存成面向右，ax、ay 是腳底在格子裡的位置。
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";

const CACHE = process.argv[2];
if (!CACHE) throw new Error("要給暫存資料夾");
fs.mkdirSync(CACHE, { recursive: true });
// 部署時由道具那支 Worker 供應（scripts/cf/build.mjs 搬）。不要放進 public/assets：資料更新會把不認得的檔刪掉
const OUT = "public/arena";
fs.mkdirSync(OUT, { recursive: true });
const API = "https://maplestory.io/api";
const MAP = 100010000;

const MOBS = [210100, 1110100, 1210103, 2110200, 2230101, 3230100, 3210800, 4230103, 4230126, 5130103, 5130101, 6130100, 7130100, 8140000];
/** 造型（TWMS 256）：前兩件是身體、頭 */
const LOOKS = {
  warrior: [2001, 12001, 30020, 20001, 1002004, 1040015, 1060008, 1072007],
  archer: [2001, 12001, 31002, 21000, 1002010, 1040067, 1060056, 1072015],
  mage: [2001, 12001, 30030, 20000, 1002017, 1050003, 1072019],
  thief: [2001, 12001, 35471, 20428, 1050018, 1072171, 1002083],
};
/** [造型, 武器種類, 武器 id, 站走編號, 攻擊動作] */
const HEROES = [
  ["warrior", "單手劍", 1302002, 1, "swingO1"], ["warrior", "單手斧", 1312000, 1, "swingO1"], ["warrior", "單手棍", 1322000, 1, "swingO1"],
  ["warrior", "雙手劍", 1402001, 1, "swingT1"], ["warrior", "雙手斧", 1412001, 1, "swingT1"], ["warrior", "雙手棍", 1422000, 1, "swingT1"],
  ["warrior", "槍", 1432000, 2, "stabT1"], ["warrior", "矛", 1442000, 2, "swingP1"],
  ["archer", "弓", 1452002, 1, "shoot1"], ["archer", "弩", 1462001, 1, "shoot2"],
  ["mage", "短杖", 1372005, 1, "swingO1"], ["mage", "長杖", 1382000, 1, "swingO1"],
  ["thief", "拳套", 1472000, 1, "swingO1"], ["thief", "短刀", 1332000, 1, "stabO1"],
];

async function grab(url, attempt = 0) {
  const file = path.join(CACHE, createHash("md5").update(url).digest("hex"));
  if (fs.existsSync(file)) return fs.readFileSync(file);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(40_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(file, body);
    return body;
  } catch (error) {
    if (attempt >= 2) throw new Error(`${url.slice(0, 120)}：${error.message}`);
    return grab(url, attempt + 1);
  }
}
async function pool(list, size, work) {
  const queue = [...list.entries()];
  const out = [];
  await Promise.all(Array.from({ length: size }, async () => {
    for (let next; (next = queue.shift()); ) out[next[0]] = await work(next[1]);
  }));
  return out;
}

/** 檔名固定、瀏覽器快取一天：網址帶內容雜湊，重抓才不會拿新座標去切舊圖 */
const version = file => createHash("sha1").update(fs.readFileSync(path.join(OUT, file))).digest("hex").slice(0, 8);
/** 一串格子（各有像素與腳底位置）→ 裁成一樣大、橫排成一張 */
async function sheet(name, acts) {
  const frames = Object.values(acts).flat();
  let left = 0, right = 0, up = 0, down = 0;
  for (const f of frames) {
    left = Math.max(left, f.ax - f.x0); right = Math.max(right, f.x1 + 1 - f.ax);
    up = Math.max(up, f.ay - f.y0); down = Math.max(down, f.y1 + 1 - f.ay);
  }
  const w = Math.ceil(left + right), h = Math.ceil(up + down);
  const layers = await Promise.all(frames.map(async (f, i) => ({
    input: await sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).extract({ left: f.x0, top: f.y0, width: f.x1 - f.x0 + 1, height: f.y1 - f.y0 + 1 }).png().toBuffer(),
    left: Math.round(i * w + left - (f.ax - f.x0)), top: Math.round(up - (f.ay - f.y0)),
  })));
  const file = `${name}.webp`;
  await sharp({ create: { width: w * frames.length, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).webp({ lossless: true, effort: 5 }).toFile(path.join(OUT, file));
  const index = {};
  let start = 0;
  for (const [act, list] of Object.entries(acts)) { index[act] = [start, list.length]; start += list.length; }
  return { src: `/arena/${file}?v=${version(file)}`, w, h, ax: Math.round(left), ay: Math.round(up), acts: index };
}
/** 有畫到東西的範圍 */
function bounds(data, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1 };
}

async function hero([look, type, weapon, walk, attack]) {
  const parts = [...LOOKS[look], weapon].map(itemId => ({ itemId, region: "TWMS", version: "256" }));
  const base = `${API}/character/${encodeURIComponent(JSON.stringify(parts).slice(1, -1))}`;
  const act = async stance => {
    const all = await Promise.all([0, 1, 2, 3, 4, 5].map(async n => {
      const { data, info } = await sharp(await grab(`${base}/${stance}/${n}?resize=1&renderMode=4&flipX=false`)).ensureAlpha().flop().raw().toBuffer({ resolveWithObject: true });
      return { data, w: info.width, h: info.height, ax: info.width / 2, ay: info.height / 2, ...bounds(data, info.width, info.height) };
    }));
    const loop = all.findIndex((f, i) => i > 0 && f.w === all[0].w && f.h === all[0].h && f.data.equals(all[0].data));
    return all.slice(0, loop < 0 ? all.length : loop);
  };
  const [stand, step, jump, hitting, climb] = await Promise.all([act(`stand${walk}`), act(`walk${walk}`), act("jump"), act(attack), act("ladder")]);
  // 面板「外觀」那頁的小圖：每一系第一種武器的站姿
  if (HEROES.find(entry => entry[0] === look)[1] === type) {
    const f = stand[0];
    await sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).extract({ left: f.x0, top: f.y0, width: f.x1 - f.x0 + 1, height: f.y1 - f.y0 + 1 }).webp({ lossless: true }).toFile(path.join(OUT, `thumb-${look}.webp`));
  }
  return [`${look}-${type}`, await sheet(`hero-${look}-${weapon}`, { stand, walk: step, jump: jump.slice(0, 1), attack: hitting, climb: climb.slice(0, 2) })];
}
async function mob(id) {
  const info = JSON.parse(await grab(`${API}/GMS/83/mob/${id}`));
  const act = async name => {
    const { data, info: meta } = await sharp(await grab(`${API}/GMS/83/mob/${id}/render/${name}`), { animated: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const h = meta.pageHeight ?? meta.height, w = meta.width, size = w * h * 4;
    const frames = Array.from({ length: meta.height / h }, (_, i) => {
      // GIF 是面向左，翻成面向右；整段動作共用一個框
      const raw = data.subarray(i * size, (i + 1) * size), flipped = Buffer.alloc(size);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.copy(flipped, (y * w + x) * 4, (y * w + w - 1 - x) * 4, (y * w + w - x) * 4);
      return { data: flipped, w, h, ...bounds(flipped, w, h) };
    }).filter(f => f.x1 >= 0);
    // 框的上下左右會多留空白，不能拿框底當腳底：腳底＝整段最低的那一點，左右＝第一格最下面四分之一的中心
    const ay = Math.max(...frames.map(f => f.y1)) + 1;
    const [first] = frames;
    let sum = 0, count = 0;
    for (let y = Math.round(first.y1 - (first.y1 - first.y0) / 4); y <= first.y1; y++) for (let x = first.x0; x <= first.x1; x++) if (first.data[(y * w + x) * 4 + 3] > 8) { sum += x; count++; }
    return frames.map(f => ({ ...f, ax: Math.round(sum / count), ay }));
  };
  const names = Object.keys(info.framebooks);
  const [stand, move, hit, die] = await Promise.all([act("stand"), act("move"), act(names.find(n => n.startsWith("hit"))), act(names.find(n => n.startsWith("die")))]);
  // top：站著時身體多高（跳起來那幾格不算），傷害數字跟血條放在這上面
  return [id, { ...(await sheet(`mob-${id}`, { stand, move, hit, die })), top: stand[0].ay - stand[0].y0 }];
}

/** 地板：同一高度接在一起的合成一條；斜的、牆壁不收 */
async function map() {
  const [raw, png] = await Promise.all([grab(`${API}/GMS/83/map/${MAP}`), grab(`${API}/GMS/83/map/${MAP}/render`)]);
  const data = JSON.parse(raw);
  const flat = Object.values(data.footholds).filter(f => f.x2 > f.x1 && f.y1 === f.y2).sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);
  const lines = [];
  for (const f of flat) {
    const last = lines.at(-1);
    if (last && last[2] === f.y1 && f.x1 <= last[1]) last[1] = Math.max(last[1], f.x2);
    else lines.push([f.x1, f.x2, f.y1]);
  }
  const spawns = data.mobs.filter(m => m.id < 9_000_000 && lines.some(l => l[2] === m.y && m.x > l[0] + 20 && m.x < l[1] - 20)).map(m => [m.x, m.y]);
  // v3.37：effort 6（壓久一點）同樣品質小 7%（525KB → 487KB）。地圖是像素圖，品質再降會糊；無損反而要 570KB
  const image = await sharp(png).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(path.join(OUT, "map.webp"));
  // 圖上位置＝世界座標＋(ox, oy)：腳本量法＝最下面那條地板的草皮高度、最左地板的左緣
  return { id: MAP, w: image.width, h: image.height, ox: 630, oy: 611, lines, ropes: (data.ladderRopes ?? []).map(r => [r.x, r.y1, r.y2]), spawns: [...new Map(spawns.map(s => [s.join(), s])).values()] };
}

const [mapInfo, mobs, heroes] = await Promise.all([map(), pool(MOBS, 4, mob), pool(HEROES, 3, hero)]);
// 首頁那張卡的小圖：盜賊對著藍水靈丟鏢
{
  const crop = { left: 760, top: 850, width: 480, height: 216 };
  const cell = async (sprite, act, n, flip) => {
    const image = sharp(path.join("public", sprite.src)).extract({ left: (sprite.acts[act][0] + n) * sprite.w, top: 0, width: sprite.w, height: sprite.h });
    return (flip ? image.flop() : image).png().toBuffer();
  };
  const find = (list, key) => list.find(entry => entry[0] === key)[1];
  const thief = find(heroes, "thief-拳套"), slime = find(mobs, 1210103);
  const ground = 455 + mapInfo.oy - crop.top;
  const put = async (sprite, act, n, x, flip) => ({ input: await cell(sprite, act, n, flip), left: x - sprite.ax, top: ground - sprite.ay });
  const base = await sharp({ create: { width: 480, height: 216, channels: 4, background: "#8fd0f5" } }).composite([{ input: await sharp(path.join(OUT, "map.webp")).extract(crop).png().toBuffer() }]).png().toBuffer();
  await sharp(base).composite([await put(thief, "attack", 2, 170, false), await put(slime, "hit", 0, 330, true), await put(slime, "move", 2, 410, true)]).webp({ quality: 84 }).toFile(path.join(OUT, "card.webp"));
}
const write = (name, value) => fs.writeFileSync(`src/lib/arena/${name}`, `${JSON.stringify(value)}\n`);
fs.mkdirSync("src/lib/arena", { recursive: true });
write("map.gen.json", { ...mapInfo, v: version("map.webp") });
write("sprites.gen.json", { mobs: Object.fromEntries(mobs), heroes: Object.fromEntries(heroes) });
for (const f of fs.readdirSync(OUT)) console.log(f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024), "KB");
console.log("地板", mapInfo.lines.length, "刷怪點", mapInfo.spawns.length, JSON.stringify(mapInfo.lines));
for (const [k, v] of [...mobs, ...heroes]) console.log(k, v.w, v.h, JSON.stringify(v.acts));
