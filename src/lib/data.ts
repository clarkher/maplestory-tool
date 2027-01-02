"use client";

import type {
  AtlasIndex, BuyQuestData, FarmingRow, GuideCommon, GuideJob, Item, Job, MapRecord, Meta, Monster, PortalEdge, Quest, Region, SearchRow, Skill,
  TrainingRow,
} from "./types";
import type { GearData } from "./gear";
import { tidyQuests } from "./unnamed";
import type { GoDoors } from "./go-view";
import type { RawSpeedNames } from "./speed/names";
import type { ScrollSimData } from "./scroll-sim/types";
import type { AvatarData } from "./avatar/types";

/**
 * 資料檔全部是編譯期產生的靜態 JSON，第一次用到才抓、抓過就留著。
 * 原站把 19MB 的道具資料當同步 script 一次吞掉，這裡刻意反過來：
 * 首頁只需要 meta，要查道具才會載道具。
 */
const cache = new Map<string, Promise<unknown>>();

/**
 * meta 一定要繞過瀏覽器快取。
 *
 * 一開始所有資料檔都用 force-cache + max-age 一小時，結果遊戲資料更新後，
 * 已經來過的人還是拿到舊檔，自動更新等於沒作用（實際看到畫面上還是舊的地圖名）。
 * 現在改成：meta 每次重新驗證，其他檔案掛上 meta 的建置時間當版本號——
 * 沒改版就命中快取，改版了網址就變，立刻拿到新的。
 */
let versionPromise: Promise<string> | null = null;

function loadVersion(): Promise<string> {
  if (!versionPromise) {
    versionPromise = fetch("/data/meta.json", { cache: "no-cache" })
      .then(response => {
        if (!response.ok) throw new Error(`載入 meta 失敗（${response.status}）`);
        return response.json() as Promise<Meta>;
      })
      .then(meta => {
        cache.set("meta", Promise.resolve(meta));
        ready.set("meta", meta);
        return meta.builtAt || "0";
      });
  }
  return versionPromise;
}

/**
 * 已經載好的資料，同步拿得到。Promise 就算早就完成，也要等下一輪才拿到值，
 * 頁面會先畫一次「載入中」；再進同一頁時直接從這裡拿，第一個畫面就是完整清單。
 *
 * 頁面用 useState(peekX) 當初始值不會跟伺服器畫的對不起來，前提是：伺服器上這裡永遠是空的（effect 不在伺服器跑），
 * 整頁載入 hydrate 時也還是空的——頁面跟外框（SiteHeader、SiteFooter）同一輪 hydrate，effect 都還沒跑。
 * 加 loading.tsx 或在頁面外包 Suspense 會讓頁面比外框晚 hydrate（外框的 effect 可能先載好資料），到時要改用
 * useSyncExternalStore(…, peekX, () => null) 拿初始值。
 */
const ready = new Map<string, unknown>();

function load<T>(name: string): Promise<T> {
  let pending = cache.get(name) as Promise<T> | undefined;
  if (!pending) {
    pending = loadVersion()
      .then(version => fetch(`/data/${name}.json?v=${encodeURIComponent(version)}`, { cache: "force-cache" }))
      .then(response => {
        if (!response.ok) throw new Error(`載入 ${name} 失敗（${response.status}）`);
        return response.json() as Promise<T>;
      })
      .then(raw => {
        // 任務：沒名字的道具、地圖換成站上的說法（unnamed.ts），跟伺服器畫的任務頁同一套
        const data = (name === "quests" ? tidyQuests(raw as Quest[]) : raw) as T;
        ready.set(name, data);
        return data;
      });
    cache.set(name, pending as Promise<unknown>);
  }
  return pending;
}

function peek<T>(name: string): T | null {
  return (ready.get(name) as T | undefined) ?? null;
}

/** 查資料四頁、首頁用：載過就同步拿到，沒載過是 null */
export const peekMaps = () => peek<Record<string, MapRecord>>("maps");
export const peekMonsters = () => peek<Monster[]>("monsters");
export const peekItems = () => peek<Item[]>("items");
export const peekQuests = () => peek<Quest[]>("quests");
export const peekSkills = () => peek<Skill[]>("skills");
export const peekMeta = () => peek<Meta>("meta");
export const peekTraining = () => peek<TrainingRow[]>("training");
export const peekGraph = () => peek<Record<string, PortalEdge[]>>("graph");
export const peekNearestTown = () => peek<Record<string, [number, number]>>("nearest-town");
export const peekGear = () => peek<GearData>("gear");
export const peekGuideCommon = () => peek<GuideCommon>("guides/common");
export const peekGuide = (job: number) => peek<GuideJob>(`guides/${job}`);
export const peekFarming = () => peek<Record<string, FarmingRow[]>>("farming");
export const peekBuyQuests = () => peek<BuyQuestData>("buy-quests");
export const peekAtlasIndex = () => peek<AtlasIndex>("atlas-index");
export const peekGoDoors = () => peek<GoDoors>("go-doors");
export const peekMapRenders = () => peek<Record<string, string>>("map-renders");

export const loadMeta = (): Promise<Meta> => {
  const cached = cache.get("meta") as Promise<Meta> | undefined;
  if (cached) return cached;
  return loadVersion().then(() => cache.get("meta") as Promise<Meta>);
};
export const loadMaps = () => load<Record<string, MapRecord>>("maps");
/**
 * 載 graph 的頁（首頁、練功、任務…）之後多半會按「帶我去」：圈門要的兩個小檔（共約 50 KB）順手先載，
 * 進 /go 時 peek 得到，第一個畫面就是有圖的路線，不會多閃一次「載入地圖資料…」。載不到不管（/go 自己會再載、再退回純文字）。
 */
export const loadGraph = () => {
  void load("go-doors").catch(() => {});
  void load("map-renders").catch(() => {});
  return load<Record<string, PortalEdge[]>>("graph");
};
export const loadNearestTown = () => load<Record<string, [number, number]>>("nearest-town");
export const loadMonsters = () => load<Monster[]>("monsters");
export const loadItems = () => load<Item[]>("items");
export const loadQuests = () => load<Quest[]>("quests");
export const loadSkills = () => load<Skill[]>("skills");
export const loadJobs = () => load<Job[]>("jobs");
export const loadTraining = () => load<TrainingRow[]>("training");
export const loadFarming = () => load<Record<string, FarmingRow[]>>("farming");
export const loadRegions = () => load<Region[]>("regions");
export const loadSearch = () => load<SearchRow[]>("search");
export const loadBuyQuests = () => load<BuyQuestData>("buy-quests");
/** 有頁的地圖、NPC id（atlas-index.json 跟 meta 同一次建置寫，照其他資料檔掛版本號＋長快取） */
export const loadAtlasIndex = () => load<AtlasIndex>("atlas-index");
/** 地圖導航圈出要走的門：每張圖的範圍、通往每個目的地的門座標（go-doors.json，跟 meta 同一次建置寫） */
export const loadGoDoors = () => load<GoDoors>("go-doors");
/** 有整張地圖畫面的圖 → 圖檔版本（map-renders.json；圖檔網址另外掛這個版本） */
export const loadMapRenders = () => load<Record<string, string>>("map-renders");
/**
 * 練功測速的名字樣板（職業、街道、地圖名；本機 npm run speed:glyphs 產）。
 * 檔案是手動重產的、不跟 meta 的建置時間走，掛版本號 + 長快取會一直拿到舊樣板，
 * 所以跟 gear.json 一樣每次回伺服器確認（next.config 設 must-revalidate），沒變就 304。
 */
let speedNamesPromise: Promise<RawSpeedNames> | null = null;
export function loadSpeedNames(): Promise<RawSpeedNames> {
  if (!speedNamesPromise) {
    speedNamesPromise = fetch("/data/speed-names.json", { cache: "no-cache" })
      .then(response => {
        if (!response.ok) throw new Error(`載入名字樣板失敗（${response.status}）`);
        return response.json() as Promise<RawSpeedNames>;
      })
      .then(names => {
        ready.set("speed-names", names);
        return names;
      });
    // 載失敗不要記住，下次再試
    speedNamesPromise.catch(() => {
      speedNamesPromise = null;
    });
  }
  return speedNamesPromise;
}
/**
 * 裝備卡的資料：一半是玩家攻略（研究檔），研究改了但遊戲資料沒變時 meta 的版本號不會動，
 * 跟 guides/common.json 一樣每次回伺服器確認（next.config 對 /data/gear.json 設 must-revalidate），沒變就 304。
 */
let gearPromise: Promise<GearData> | null = null;
export function loadGear(): Promise<GearData> {
  if (!gearPromise) {
    gearPromise = fetch("/data/gear.json", { cache: "no-cache" })
      .then(response => {
        if (!response.ok) throw new Error(`載入裝備資料失敗（${response.status}）`);
        return response.json() as Promise<GearData>;
      })
      .then(gear => {
        ready.set("gear", gear);
        return gear;
      });
    // 載失敗不要記住，下次再試
    gearPromise.catch(() => {
      gearPromise = null;
    });
  }
  return gearPromise;
}
/**
 * 衝卷模擬的小檔（卷軸、白衣、可衝裝備）：跟 gear.json 一樣由 build-gear 寫、可以單獨重跑（meta 版本號不會動），
 * 所以也每次回伺服器確認（next.config 對 /data/scroll-sim.json 設 must-revalidate），沒變就 304。
 */
let scrollSimPromise: Promise<ScrollSimData> | null = null;
export function loadScrollSim(): Promise<ScrollSimData> {
  if (!scrollSimPromise) {
    scrollSimPromise = fetch("/data/scroll-sim.json", { cache: "no-cache" })
      .then(response => {
        if (!response.ok) throw new Error(`載入卷軸資料失敗（${response.status}）`);
        return response.json() as Promise<ScrollSimData>;
      })
      .then(data => {
        ready.set("scroll-sim", data);
        return data;
      });
    // 載失敗不要記住，下次再試
    scrollSimPromise.catch(() => {
      scrollSimPromise = null;
    });
  }
  return scrollSimPromise;
}
export const peekScrollSim = () => peek<ScrollSimData>("scroll-sim");

/**
 * 紙娃娃的小檔（膚色、髮型、臉型、12 類裝備）：跟 scroll-sim.json 一樣由 build-gear 寫、可以單獨重跑，
 * 所以每次回伺服器確認（cache-headers 對 /data/avatar.json 設 must-revalidate），沒變就 304。
 */
let avatarPromise: Promise<AvatarData> | null = null;
export function loadAvatar(): Promise<AvatarData> {
  if (!avatarPromise) {
    avatarPromise = fetch("/data/avatar.json", { cache: "no-cache" })
      .then(response => {
        if (!response.ok) throw new Error(`載入紙娃娃資料失敗（${response.status}）`);
        return response.json() as Promise<AvatarData>;
      })
      .then(data => {
        ready.set("avatar", data);
        return data;
      });
    // 載失敗不要記住，下次再試
    avatarPromise.catch(() => {
      avatarPromise = null;
    });
  }
  return avatarPromise;
}
export const peekAvatar = () => peek<AvatarData>("avatar");

/**
 * 玩家攻略跟遊戲資料是兩條獨立的更新線，不能共用 meta 的版本號——
 * 攻略改了但遊戲資料沒變時，瀏覽器會一直拿快取的舊攻略。
 * 所以 common.json 每次回伺服器確認，每職一檔的攻略掛 common 的建置時間當版本號。
 */
let guideCommon: Promise<GuideCommon> | null = null;

export function loadGuideCommon(): Promise<GuideCommon> {
  if (!guideCommon) {
    guideCommon = fetch("/data/guides/common.json", { cache: "no-cache" })
      .then(response => {
        if (!response.ok) throw new Error(`載入攻略失敗（${response.status}）`);
        return response.json() as Promise<GuideCommon>;
      })
      .then(common => {
        ready.set("guides/common", common);
        return common;
      });
    // 載失敗不要記住，下次再試（打開「換其他職業」會先在背景載攻略，網路一時不穩不能讓攻略一直讀不到）
    guideCommon.catch(() => {
      guideCommon = null;
    });
  }
  return guideCommon;
}

/** 每個職業一檔，只載自己職業的 */
export function loadGuide(job: number): Promise<GuideJob> {
  const name = `guides/${job}`;
  let pending = cache.get(name) as Promise<GuideJob> | undefined;
  if (!pending) {
    pending = loadGuideCommon()
      .then(common => fetch(`/data/${name}.json?v=${encodeURIComponent(common.builtAt)}`, { cache: "force-cache" }))
      .then(response => {
        if (!response.ok) throw new Error(`載入攻略失敗（${response.status}）`);
        return response.json() as Promise<GuideJob>;
      })
      .then(guide => {
        ready.set(name, guide);
        return guide;
      });
    cache.set(name, pending);
    // 載失敗不要記住，下次再試（同上）
    const failed = pending;
    failed.catch(() => {
      if (cache.get(name) === failed) cache.delete(name);
    });
  }
  return pending;
}

/**
 * 地圖顯示名稱。
 * 只用中文——沒有中文名的地圖屬於還沒開放的內容，顯示英文原名對玩家沒有幫助
 * （遊戲裡看到的是中文），套別的版本的中文名又會給錯地名。
 */
export function mapName(maps: Record<string, MapRecord>, id: number | undefined | null): string {
  if (id === undefined || id === null) return "未知地圖";
  return maps[String(id)]?.zh || "未開放地圖";
}

export function mapStreet(maps: Record<string, MapRecord>, id: number): string {
  return maps[String(id)]?.st || "";
}

// 圖檔網址搬到 asset-paths.ts（伺服器的靜態頁也要用，這個檔是 "use client"）
export { itemImage, minimapImage, monsterImage, npcImage, skillImage } from "./asset-paths";
