import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FOURTH_JOBS, LAST_GAP_DAYS, STATIONS, fourthJobOf, isLate, isOpen, nextStation, splitStations, staleNotice, stationWhy, type Station } from "@/lib/future/forecast";
import type { Item } from "@/lib/types";

const readData = <T,>(name: string): T => JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "public/data", name), "utf8"));

describe("未來視：預測的時間", () => {
  it("上一次間隔真的是 78 天、往後算落在 12/31 那週（數字改了文字要跟著改）", () => {
    const day = 86_400_000;
    expect((Date.parse("2026-10-15") - Date.parse("2026-07-29")) / day).toBe(LAST_GAP_DAYS);
    expect(new Date(Date.parse("2026-10-15") + LAST_GAP_DAYS * day).toISOString().slice(0, 10)).toBe("2027-01-01");
    expect(new Date("2026-12-31T00:00:00Z").getUTCDay()).toBe(4); // 12/31 是週四（例行維護日）
  });

  it("預測還沒更新時，發佈會一開始頁頂就要講；之前不講", () => {
    expect(staleNotice(Date.parse("2026-11-21T12:59:00+08:00"), "2026-11-06")).toBeNull();
    expect(staleNotice(Date.parse("2026-11-21T13:00:00+08:00"), "2026-11-06")).toContain("發佈會");
    expect(staleNotice(Date.parse("2026-11-22T13:00:00+08:00"), "2026-11-22")).toBeNull();
    expect(staleNotice(Date.parse("2026-11-22T13:00:00+08:00"))).toBeNull(); // 11/21 已照發佈會更新
  });

  it("發佈會公布的日期都是例行維護日（週四），標「官方」", () => {
    for (const [id, day] of [["next", "2026-12-17"], ["newyear", "2026-12-31"], ["jan", "2027-01-07"], ["lantern", "2027-01-28"]] as const) {
      const station = STATIONS.find(s => s.id === id)!;
      expect(station.certainty, id).toBe("官方");
      expect(new Date(`${day}T00:00:00Z`).getUTCDay(), id).toBe(4);
    }
  });

  it("預估窗過了標比預估晚；有官方日期的站不寫預估窗（日期到了是排進已開放，不是標「還沒開」）", () => {
    const guess: Station = { id: "x", when: "約 3 月", title: "t", certainty: "推估", why: "w", endsAt: "2027-03-31T23:59:59+08:00", sources: [] };
    expect(isLate(guess, Date.parse("2027-03-31T12:00:00+08:00"))).toBe(false);
    expect(isLate(guess, Date.parse("2027-04-01T00:00:00+08:00"))).toBe(true);
    for (const station of STATIONS) {
      if (station.opensAt) expect(station.endsAt, station.id).toBeUndefined();
      expect(isLate(station, Date.parse("2030-01-01")), station.id).toBe(false);
    }
  });
});

describe("未來視：日期到了自己分「已開放／接下來」（v3.40）", () => {
  const at = (iso: string) => Date.parse(iso);
  const ids = (stations: Station[]) => stations.map(station => station.id);

  it("官方日期的站都寫了 opensAt，而且就是 when 那一天", () => {
    for (const [id, day] of [["party", "2026-11-21"], ["next", "2026-12-17"], ["newyear", "2026-12-31"], ["jan", "2027-01-07"], ["lantern", "2027-01-28"]] as const) {
      expect(STATIONS.find(s => s.id === id)!.opensAt, id).toBe(`${day}T00:00:00+08:00`);
    }
    // 沒有確定日期的不寫，永遠在「接下來」
    for (const id of ["ludi", "far"]) expect(STATIONS.find(s => s.id === id)!.opensAt, id).toBeUndefined();
  });

  it("1/2：發佈會、12/17、跨年已開放（最近的在前），下一版是 1/7", () => {
    const now = at("2027-01-02T10:00:00+08:00");
    const { upcoming, opened } = splitStations(now);
    expect(ids(opened)).toEqual(["newyear", "next", "party"]);
    expect(ids(upcoming)).toEqual(["jan", "lantern", "ludi", "far"]);
    expect(nextStation(now)?.id).toBe("jan");
  });

  it("1/6 23:59 下一版還是 1/7；1/7 00:00 起 1/7 那站排進已開放，下一版換成 1/28", () => {
    expect(nextStation(at("2027-01-06T23:59:00+08:00"))?.id).toBe("jan");
    const now = at("2027-01-07T00:00:00+08:00");
    expect(ids(splitStations(now).opened)[0]).toBe("jan");
    expect(nextStation(now)?.id).toBe("lantern");
  });

  it("1/28 之後下一版是玩具城；沒有日期的站不會自己跑進已開放", () => {
    const now = at("2027-06-01T00:00:00+08:00");
    expect(nextStation(now)?.id).toBe("ludi");
    expect(ids(splitStations(now).upcoming)).toEqual(["ludi", "far"]);
  });

  it("開放後換說法：1/7 那站不再寫「官方 12/31 公布」，1/28 那站不再寫「還沒公布」", () => {
    const jan = STATIONS.find(s => s.id === "jan")!;
    expect(stationWhy(jan, at("2027-01-06T12:00:00+08:00"))).toBe(jan.why);
    expect(stationWhy(jan, at("2027-01-07T12:00:00+08:00"))).toBe(jan.openedWhy);
    const lantern = STATIONS.find(s => s.id === "lantern")!;
    expect(stationWhy(lantern, at("2027-01-27T12:00:00+08:00"))).toContain("還沒公布");
    expect(stationWhy(lantern, at("2027-01-28T12:00:00+08:00"))).not.toContain("還沒公布");
  });

  it("今天已經開放的站：不留別的版本（Artale）的準備清單跟前置推測，改連站上的攻略，連到的攻略真的有", () => {
    const now = at("2027-01-02T10:00:00+08:00");
    for (const station of STATIONS.filter(s => isOpen(s, now))) {
      expect(station.prep, station.id).toBeUndefined();
      expect(station.quests, station.id).toBeUndefined();
      expect(station.why, station.id).not.toContain("Artale");
      expect(station.guides?.length, station.id).toBeGreaterThan(0);
    }
    for (const station of STATIONS) {
      for (const guide of station.guides ?? []) {
        const slug = /^\/guides\/([a-z0-9-]+)$/.exec(guide.href)?.[1];
        expect(slug, guide.href).toBeTruthy();
        expect(fs.existsSync(path.resolve(process.cwd(), "src/content/guides", `${slug}.md`)), guide.href).toBe(true);
      }
    }
  });

  it("畫面不再手動指定下一版是哪一站", () => {
    const view = fs.readFileSync(path.resolve(process.cwd(), "src/app/future/FutureView.tsx"), "utf8");
    expect(view).not.toMatch(/station\.id === "/);
    expect(view).toContain("nextStation(now)");
  });
});

describe("未來視：手寫的內容對得上遊戲資料", () => {
  const items = readData<Item[]>("items.json");
  const byId = new Map(items.map(item => [item.id, item]));

  it("每件準備道具站上都有；名字一致（秘咒那筆是在講錢）；每條都有出處", () => {
    for (const station of STATIONS) {
      expect(station.sources.length, station.id).toBeGreaterThan(0);
      for (const prep of station.prep ?? []) {
        const item = byId.get(prep.item);
        expect(item, prep.name).toBeTruthy();
        if (prep.item !== 4031348) expect(item!.n).toBe(prep.name);
        expect(prep.source.href).toMatch(/^https:/);
      }
    }
  });

  it("寫「打某怪」的道具，那隻怪真的掉", () => {
    const monsters = new Map(readData<Array<{ id: number; n: string }>>("monsters.json").map(m => [m.id, m.n]));
    const mobsOf = (id: number) => (byId.get(id)?.dm ?? []).map(mob => monsters.get(mob));
    expect(mobsOf(4000082)).toContain("礦山殭屍");
    expect(mobsOf(2050004)).toEqual(expect.arrayContaining(["蝴蝶精", "黑格里芬"]));
    expect(mobsOf(4004000)).toEqual(expect.arrayContaining(["石球", "利堤"]));
  });

  it("材料檔的四轉職業跟畫面的名字表一模一樣；現在拿得到的都寫得出怎麼拿", () => {
    const future = readData<{ crafts: { now: Array<{ n: string; how: unknown[] }> }; fourthJob: Record<string, { now: Array<{ how: unknown[] }> }> }>("future.json");
    expect(Object.keys(future.fourthJob).map(Number).sort((a, b) => a - b)).toEqual(FOURTH_JOBS.map(([id]) => id));
    for (const row of future.crafts.now) expect(row.how.length, row.n).toBeGreaterThan(0);
    for (const job of Object.values(future.fourthJob)) for (const row of job.now) expect(row.how.length).toBeGreaterThan(0);
    expect(future.crafts.now.slice(0, 4).map(row => row.n)).toEqual(["螺絲釘", "鋼鐵", "龍皮", "動物皮"]);
  });
});

describe("未來視：畫面規矩", () => {
  it("手寫的字跟畫面都沒有 emoji", () => {
    for (const file of ["src/lib/future/forecast.ts", "src/app/future/FutureView.tsx", "src/app/future/page.tsx"]) {
      expect(fs.readFileSync(path.resolve(process.cwd(), file), "utf8"), file).not.toMatch(/[\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u{1F000}-\u{1FAFF}]/u);
    }
  });
});

describe("未來視：玩家的職業接到哪個四轉", () => {
  it("二轉、三轉接得到；初心者、一轉、四碼職業沒有", () => {
    expect(fourthJobOf(210)).toBe(212);
    expect(fourthJobOf(211)).toBe(212);
    expect(fourthJobOf(321)).toBe(322);
    expect(fourthJobOf(512)).toBe(512);
    expect(fourthJobOf(0)).toBeNull();
    expect(fourthJobOf(-1)).toBeNull();
    expect(fourthJobOf(200)).toBeNull();
    expect(fourthJobOf(2112)).toBeNull();
  });
});
