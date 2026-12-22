/**
 * 練功場的外觀：預設造型（圖在 public/arena），或自己的紙娃娃（跟 maplestory.io 要站、走、跳、打、爬 13 格，拼成一樣的格式）。
 * 外觀不影響傷害；武器畫玩家選的那把，那把畫不出來就畫同一種最基本的。
 */
import { itemIndex, type Outfit } from "../avatar/outfit";
import { characterUrl } from "../avatar/render";
import type { AvatarData } from "../avatar/types";

/** 武器種類 → [最基本那把, 站走用第幾種, 攻擊動作]，跟 scripts/arena-assets.mjs 的 HEROES 同一張表 */
export const WEAPON_POSE: Record<string, [number, 1 | 2, string]> = {
  單手劍: [1302002, 1, "swingO1"], 單手斧: [1312000, 1, "swingO1"], 單手棍: [1322000, 1, "swingO1"], 雙手劍: [1402001, 1, "swingT1"], 雙手斧: [1412001, 1, "swingT1"],
  雙手棍: [1422000, 1, "swingT1"], 槍: [1432000, 2, "stabT1"], 矛: [1442000, 2, "swingP1"], 弓: [1452002, 1, "shoot1"], 弩: [1462001, 1, "shoot2"],
  短杖: [1372005, 1, "swingO1"], 長杖: [1382000, 1, "swingO1"], 拳套: [1472000, 1, "swingO1"], 短刀: [1332000, 1, "stabO1"],
};
const COUNTS = { stand: 3, walk: 4, jump: 1, attack: 3, climb: 2 };
const TIMEOUT_MS = 20_000;

/** 拿著這把武器的穿搭（表情、動作、翻面都用預設） */
export function armed(outfit: Outfit, data: AvatarData, weaponId: number | null, type: string): Outfit {
  const items = itemIndex(data);
  const drawable = (id: number | null | undefined) => (id != null && items.get(id)?.r ? id : undefined);
  const wear = { ...outfit.wear, weapon: drawable(weaponId) ?? drawable(WEAPON_POSE[type]?.[0]) };
  if (wear.weapon === undefined) delete wear.weapon;
  else if (items.get(wear.weapon)?.h) delete wear.shield;
  return { ...outfit, wear, pose: "stand", flip: false };
}

export function lookUrls(outfit: Outfit, data: AvatarData, type: string): Array<{ act: keyof typeof COUNTS; url: string }> {
  const [, pose, attack] = WEAPON_POSE[type] ?? WEAPON_POSE.單手劍;
  const stance = { stand: `stand${pose}`, walk: `walk${pose}`, jump: "jump", attack, climb: "ladder" };
  return (Object.keys(COUNTS) as Array<keyof typeof COUNTS>).flatMap(act =>
    Array.from({ length: COUNTS[act] }, (_, frame) => ({ act, url: characterUrl(outfit, data, { frame, resize: 1, mode: 4 }).replace(/\/stand\d\/(\d+)\?/, `/${stance[act]}/$1?`) })),
  );
}

export function loadImage(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    // 外站的圖不開 CORS 會弄髒 canvas，成績卡的截圖就出不來
    if (url.startsWith("http")) image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("圖載不到"));
    signal?.addEventListener("abort", () => reject(new Error("取消")));
    image.src = url;
  });
}

/** 全部 13 格都到了才算好；超過 20 秒或有一格失敗就丟錯（畫面留原本的造型） */
export async function loadLook(outfit: Outfit, data: AvatarData, type: string) {
  const urls = lookUrls(outfit, data, type);
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const images = await Promise.all(urls.map(entry => loadImage(entry.url, stop.signal)));
    const w = Math.max(...images.map(image => image.width));
    const h = Math.max(...images.map(image => image.height));
    const canvas = document.createElement("canvas");
    canvas.width = w * images.length;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const acts: Record<string, [number, number]> = {};
    images.forEach((image, index) => {
      acts[urls[index].act] ??= [index, COUNTS[urls[index].act]];
      // 原圖面向左、腳在正中間：翻成面向右再放進格子中間
      ctx.save();
      ctx.translate(index * w + w / 2, h / 2);
      ctx.scale(-1, 1);
      ctx.drawImage(image, -image.width / 2, -image.height / 2);
      ctx.restore();
    });
    return { img: canvas, w, h, ax: w / 2, ay: h / 2, acts };
  } finally {
    clearTimeout(timer);
  }
}
