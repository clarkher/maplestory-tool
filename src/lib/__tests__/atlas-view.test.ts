import { describe, expect, it } from "vitest";
import { mapRoute, doorList, mapHref, npcHref, labelSides, levelRange, mobCountNote, mapGroups, mapMatches, mapSearchText, mapRouteText, mapSection, mapSummary, MOB_COLORS, mobColor, npcListRows, npcMatches, npcSummary, openShopCount, pinPercent, shopRows, showNpcLabels } from "@/lib/atlas-view";
import type { AtlasMap, AtlasNpc, MapRecord, PortalEdge } from "@/lib/types";

const map1020000: AtlasMap = {
  id: 1020000,
  n: "楓葉村東郊平原",
  st: "彩虹之地",
  rg: "楓之島",
  ret: 1000000,
  b: [-422, -694, 2240, 1216],
  mobs: [
    { id: 130100, n: "木妖", lv: 4, k: 7, p: [[303, 194]], pg: 1 },
    { id: 130101, n: "紅寶", lv: 4, k: 7, p: [[1488, 79]], pg: 1 },
    { id: 210100, n: "綠水靈", lv: 6, k: 4, p: [[928, -220]], pg: 1 },
    { id: 1210100, n: "肥肥", lv: 7, k: 3, p: [[1124, -574]], pg: 1 },
  ],
  npcs: [{ id: 12100, n: "麥加", x: -21, y: 87 }],
  doors: [
    { to: 1000005, n: "草叢狩獵場Ⅰ", p: [[713, -571]] },
    { to: 1010000, n: "楓葉村", p: [[-216, 93]] },
  ],
};

const npc = (id: number) => ({ id, n: `N${id}`, x: 0, y: 0 });

describe("pinPercent", () => {
  it("麥加在 1020000 的位置", () => {
    const pos = pinPercent(map1020000.b!, [-21, 87]);
    expect(pos.left).toBeCloseTo(17.9, 1);
    expect(Math.abs(pos.top - 64.2)).toBeLessThan(0.1);
  });
  it("超出範圍就夾在 0～100", () => {
    expect(pinPercent([0, 0, 100, 100], [-50, 500])).toEqual({ left: 0, top: 100 });
  });
});

describe("mobColor", () => {
  it("6 色依序給、超過就循環", () => {
    expect(MOB_COLORS).toHaveLength(6);
    expect(mobColor(0)).toBe("#3f8f4f");
    expect(mobColor(6)).toBe(mobColor(0));
    expect(mobColor(7)).toBe("#d4553a");
  });
});

describe("levelRange", () => {
  it("等級有範圍", () => expect(levelRange(map1020000.mobs)).toBe("4～7 等"));
  it("同等級", () => expect(levelRange([{ id: 1, n: "a", lv: 12, k: 1, p: [] }, { id: 2, n: "b", lv: 12, k: 1, p: [] }])).toBe("12 等"));
  it("沒怪", () => expect(levelRange([])).toBeUndefined());
});

describe("showNpcLabels", () => {
  it("6 個以下寫名字", () => expect(showNpcLabels([1, 2, 3, 4, 5, 6].map(npc))).toBe(true));
  it("7 個只畫菱形", () => expect(showNpcLabels([1, 2, 3, 4, 5, 6, 7].map(npc))).toBe(false));
});

describe("doorList", () => {
  it("同目的地合併、座標接在一起", () => {
    const doors = doorList([
      { to: 1, n: "甲", p: [[1, 1]] },
      { to: 2, n: "乙", p: [] },
      { to: 1, n: "甲", p: [[2, 2]] },
    ]);
    expect(doors).toEqual([
      { to: 1, n: "甲", p: [[1, 1], [2, 2]] },
      { to: 2, n: "乙", p: [] },
    ]);
  });
});

describe("mapSummary", () => {
  const nameOf = (id: number) => (id === 1000000 ? "楓葉村" : undefined);
  it("1020000 寫出怪、NPC、門", () => {
    const text = mapSummary(map1020000, nameOf);
    expect(text).toContain("楓葉村東郊平原（楓之島・彩虹之地）");
    expect(text).toContain("木妖 7 隻");
    expect(text).toContain("麥加");
    expect(text).toContain("可以通往草叢狩獵場Ⅰ、楓葉村");
  });
  it("只有門的圖不寫怪、NPC", () => {
    const text = mapSummary({ ...map1020000, mobs: [], npcs: [] }, nameOf);
    expect(text).not.toContain("NPC");
    expect(text).not.toContain("隻");
    expect(text).toContain("可以通往");
  });
});

describe("mapRouteText", () => {
  const maps = { "1": { zh: "弓箭手村", t: 1 }, "2": { zh: "東邊森林" }, "3": { zh: "猴子森林" }, "4": { zh: "冰雪峽谷" }, "5": {} } as unknown as Record<string, MapRecord>;
  const graph: Record<string, PortalEdge[]> = {
    "1": [[2, "東邊", 0, 0]],
    "2": [[3, "上面", 0, 0], [5, "下面", 0, 0]],
    "3": [[4, "npc:傑夫:最上面", 0, 0, 50]],
  };
  const near = { "2": [1, 0], "3": [1, 0], "4": [1, 0], "5": [1, 0] } as Record<string, [number, number]>;

  it("從最近的城鎮走到這張圖", () => {
    expect(mapRouteText(3, graph, maps, near)).toBe("怎麼去：從弓箭手村出發，東邊森林 → 猴子森林。");
  });
  it("回傳出發城鎮跟走幾張圖（標題用）", () => {
    expect(mapRoute(3, graph, maps, near)).toMatchObject({ town: 1, steps: 2 });
  });
  it("NPC 傳送要寫找誰、幾等", () => {
    expect(mapRouteText(4, graph, maps, near)).toBe("怎麼去：從弓箭手村出發，東邊森林 → 猴子森林 → 找傑夫（Lv.50 以上） → 冰雪峽谷。");
  });
  it("城鎮自己、走不到、路上有沒名字的圖都不寫", () => {
    expect(mapRouteText(1, graph, maps, near)).toBeNull();
    expect(mapRouteText(9, graph, maps, near)).toBeNull();
    expect(mapRouteText(5, graph, maps, near)).toBeNull();
  });
  it("城鎮從最近的另一個城鎮走過去（有人搜「奇幻村怎麼去」）", () => {
    const towns = { ...maps, "6": { zh: "奇幻村", t: 1 } } as unknown as Record<string, MapRecord>;
    const withTown = { ...graph, "2": [...graph["2"], [6, "右邊", 0, 0]] } as Record<string, PortalEdge[]>;
    // 大城鎮＝至少 10 張圖的回城點
    const tenNear = { ...near, "6": [6, 0] } as Record<string, [number, number]>;
    for (let i = 0; i < 10; i += 1) tenNear[String(900 + i)] = [1, 0];
    expect(mapRouteText(6, withTown, towns, tenNear)).toBe("怎麼去：從弓箭手村出發，東邊森林 → 奇幻村。");
  });
  it("小站不當城鎮的起點", () => {
    const towns = { ...maps, "6": { zh: "奇幻村", t: 1 } } as unknown as Record<string, MapRecord>;
    const withTown = { ...graph, "2": [...graph["2"], [6, "右邊", 0, 0]] } as Record<string, PortalEdge[]>;
    expect(mapRouteText(6, withTown, towns, { ...near, "6": [6, 0] })).toBeNull();
  });
  it("路太長只留頭尾", () => {
    const long: Record<string, PortalEdge[]> = {};
    const names: Record<string, unknown> = { "100": { zh: "城鎮", t: 1 } };
    for (let i = 100; i < 110; i += 1) {
      long[String(i)] = [[i + 1, "門", 0, 0]];
      names[String(i + 1)] = { zh: `圖${i + 1}` };
    }
    expect(mapRouteText(110, long, names as Record<string, MapRecord>, { "110": [100, 0] })).toBe("怎麼去：從城鎮出發，圖101 → 圖102 → 圖103 → …（共 10 張） → 圖109 → 圖110。");
  });
});

describe("labelSides", () => {
  const b = map1020000.b!;
  const overlap = (p: { left: number; top: number }, q: { left: number; top: number }, sp: string, sq: string) =>
    sp === sq && Math.abs(p.top - q.top) < 6 && Math.abs(p.left - q.left) < 14;

  it("1020000 麥加跟「往 楓葉村」不互相蓋住", () => {
    const npc = pinPercent(b, [-21, 87]);
    const door = pinPercent(b, [-216, 93]);
    const sides = labelSides([npc, door]);
    expect(sides[0]).toBe("up");
    expect(overlap(npc, door, sides[0], sides[1])).toBe(false);
  });
  it("兩個靠很近的門，後面那個翻到下面", () => {
    expect(labelSides([{ left: 82.7, top: 73.4 }, { left: 93.9, top: 73.6 }])).toEqual(["up", "down"]);
  });
  it("離很遠的照舊放上面；靠上緣的放下面", () => {
    expect(labelSides([{ left: 10, top: 50 }, { left: 60, top: 50 }, { left: 30, top: 5 }])).toEqual(["up", "up", "down"]);
  });
});

describe("shopRows", () => {
  const duringEvent = Date.parse("2026-10-24T12:00:00+08:00");
  const afterEvent = Date.parse("2026-11-12T00:00:00+08:00");
  const end = "2026-11-11T23:59+08:00";

  it("常駐的照價格由低到高，寫「N 楓幣」", () => {
    const rows = shopRows([
      { id: 1072026, pr: 9000, s: "鞋子" },
      { id: 1002033, pr: 3000, s: "帽子" },
      { id: 1041008, pr: 5500, s: "上衣" },
    ], duringEvent);
    expect(rows.map(row => [row.id, row.price, row.until])).toEqual([
      [1002033, "3,000 楓幣", undefined],
      [1041008, "5,500 楓幣", undefined],
      [1072026, "9,000 楓幣", undefined],
    ]);
  });

  it("活動店沒過期：標到幾號、寫真的幣別跟一次幾個，排在常駐後面", () => {
    const rows = shopRows([
      { id: 2047421, pr: 3, u: "萬聖節硬幣", e: end, s: "卷軸" },
      { id: 2001001, pr: 1, k: 10, u: "萬聖節硬幣", e: end, s: "藥水" },
      { id: 1002033, pr: 3000, s: "帽子" },
    ], duringEvent);
    expect(rows.map(row => [row.id, row.price, row.until])).toEqual([
      [1002033, "3,000 楓幣", undefined],
      [2001001, "10 個 1 萬聖節硬幣", "11/11"],
      [2047421, "3 萬聖節硬幣", "11/11"],
    ]);
    expect(rows[1].e).toBe(end);
  });

  it("活動結束後（11/12 起）活動店不列；23:59 那一分鐘還算開著", () => {
    const shop = [{ id: 2001001, pr: 1, k: 10, u: "萬聖節硬幣", e: end, s: "藥水" }, { id: 1002033, pr: 3000, s: "帽子" }];
    expect(shopRows(shop, afterEvent).map(row => row.id)).toEqual([1002033]);
    expect(shopRows(shop, Date.parse("2026-11-11T23:59:30+08:00"))).toHaveLength(2);
    expect(shopRows(undefined, duringEvent)).toEqual([]);
  });
});

describe("npcSummary", () => {
  const sam: AtlasNpc = { id: 1011001, n: "山姆", img: 1, maps: [100000101], shop: Array.from({ length: 90 }, (_, i) => ({ id: i, pr: 100, s: "鞋子" })) };
  const names = (id: number) => ({ 100000101: "弓箭手村武器店", 1020000: "楓葉村東郊平原" } as Record<number, string>)[id];

  it("山姆：在哪、賣幾樣", () => {
    const text = npcSummary(sam, names);
    expect(text).toContain("弓箭手村武器店");
    expect(text).toContain("90 樣");
    expect(text).toContain("鞋子");
    expect(text).not.toContain("任務");
  });
  it("麥加：在哪、幾個任務，不提賣東西", () => {
    const maple: AtlasNpc = { id: 12100, n: "麥加", maps: [1020000], quests: [{ id: "1016", n: "麥加的修煉", r: "接・交" }, { id: "1019", n: "桑姆的考驗", r: "交" }] };
    expect(npcSummary(maple, names)).toBe("麥加在楓葉村東郊平原；2 個任務：麥加的修煉、桑姆的考驗。");
  });
  it("同名的分流圖只寫一次（行商人開在 5 張雪原的面具祭典現場）", () => {
    const vendor: AtlasNpc = { id: 9402818, n: "行商人", maps: [1, 2, 3, 4, 5], shop: [{ id: 2001001, pr: 1, s: "藥水" }] };
    expect(npcSummary(vendor, () => "雪原的面具祭典現場")).toBe("行商人在雪原的面具祭典現場；賣 1 樣：藥水。");
  });
  it("活動店過期後只算還在賣的（跟「賣什麼」卡同一個判斷），全過期就不提賣東西", () => {
    const end = "2026-11-11T23:59+08:00";
    const during = Date.parse("2026-10-24T12:00:00+08:00");
    const after = Date.parse("2026-11-12T00:00:00+08:00");
    const mixed: AtlasNpc = { id: 1, n: "雜貨商", maps: [1020000], shop: [{ id: 2001001, pr: 1, u: "萬聖節硬幣", e: end, s: "藥水" }, { id: 1002033, pr: 3000, s: "帽子" }] };
    expect(npcSummary(mixed, names, during)).toBe("雜貨商在楓葉村東郊平原；賣 2 樣：藥水、帽子。");
    expect(npcSummary(mixed, names, after)).toBe("雜貨商在楓葉村東郊平原；賣 1 樣：帽子。");
    expect(openShopCount(mixed, after)).toBe(1);
    const event: AtlasNpc = { id: 2, n: "行商人", maps: [1020000], shop: [{ id: 2001001, pr: 1, u: "萬聖節硬幣", e: end, s: "藥水" }] };
    expect(npcSummary(event, names, after)).toBe("行商人在楓葉村東郊平原。");
    expect(openShopCount(event, after)).toBe(0);
    expect(openShopCount({}, after)).toBe(0);
  });
  it("賣的、任務都講出名字：分類照樣數多到少前 3 個，任務前 3 個，多的寫「等」（搜尋結果一眼看到這個 NPC 能幹嘛）", () => {
    const shop = [...Array(5).fill("槍"), ...Array(3).fill("矛"), ...Array(2).fill("單手劍"), "雙手劍"].map((s, id) => ({ id, pr: 1, s }));
    const quests = ["A", "B", "C", "D"].map((n, i) => ({ id: String(i), n, r: "接" as const }));
    expect(npcSummary({ id: 3, n: "武器商", maps: [1020000], shop, quests }, names)).toBe("武器商在楓葉村東郊平原；賣 11 樣：槍、矛、單手劍等；4 個任務：A、B、C等。");
  });
  it("同名任務（接、交分兩筆）只寫一次名字", () => {
    const quests = [{ id: "1", n: "A", r: "接" as const }, { id: "2", n: "A", r: "交" as const }];
    expect(npcSummary({ id: 4, n: "某人", maps: [1020000], quests }, names)).toBe("某人在楓葉村東郊平原；2 個任務：A。");
  });
});

describe("mapSearchText", () => {
  it("搜怪名、NPC 名都找得到 1020000", () => {
    const text = mapSearchText(map1020000);
    expect(mapMatches(text, "紅寶")).toBe(true);
    expect(mapMatches(text, "麥加")).toBe(true);
    expect(mapMatches(text, "楓葉村東郊")).toBe(true);
    expect(mapMatches(text, "彩虹之地")).toBe(true);
    expect(mapMatches(text, "肥肥 ")).toBe(true);
    expect(mapMatches(text, "嫩寶")).toBe(false);
  });
  it("空白搜尋全部都符合", () => {
    expect(mapMatches(mapSearchText(map1020000), "  ")).toBe(true);
  });
});

describe("mapSection", () => {
  it("大陸・區域；同名或沒有區域只寫大陸", () => {
    expect(mapSection(map1020000)).toBe("楓之島・彩虹之地");
    expect(mapSection({ ...map1020000, st: "楓之島" })).toBe("楓之島");
    expect(mapSection({ ...map1020000, st: "" })).toBe("楓之島");
    expect(mapSection({ ...map1020000, rg: "", st: "彩虹之地" })).toBe("彩虹之地");
    expect(mapSection({ ...map1020000, rg: "", st: "" })).toBe("");
  });
  it("摘要句的地名也不重複", () => {
    expect(mapSummary({ ...map1020000, st: "楓之島" }, () => undefined)).toContain("楓葉村東郊平原（楓之島）");
  });
});

describe("mapGroups", () => {
  const at = (id: number, rg: string, st: string): AtlasMap => ({ ...map1020000, id, rg, st, n: `M${id}`, mobs: [], npcs: [] });
  it("照開放順序排大陸（楓之島在前），同大陸照編號，組內照編號", () => {
    const groups = mapGroups([
      at(200000000, "冰原雪域", "天空之城"),
      at(100000000, "維多利亞島", "維多利亞"),
      at(1020000, "楓之島", "彩虹之地"),
      at(10000, "楓之島", "楓之島"),
      at(100000001, "維多利亞島", "維多利亞"),
      at(3, "火星", "火星"),
    ]);
    expect(groups.map(group => group.head)).toEqual(["楓之島", "楓之島・彩虹之地", "維多利亞島・維多利亞", "冰原雪域・天空之城", "火星"]);
    expect(groups[2].rows.map(row => row.id)).toEqual([100000000, 100000001]);
  });
  it("每列只帶圖名、等級、搜尋字", () => {
    const [group] = mapGroups([map1020000]);
    expect(group.rows[0]).toEqual({ id: 1020000, n: "楓葉村東郊平原", lv: "4～7 等", q: mapSearchText(map1020000) });
    const [empty] = mapGroups([{ ...map1020000, mobs: [] }]);
    expect(empty.rows[0].lv).toBeUndefined();
  });
});

describe("npcMatches", () => {
  const npcs: AtlasNpc[] = [
    { id: 12100, n: "麥加", img: 1, maps: [1020000], quests: [{ id: "q1", n: "桑姆的考驗", r: "交" }] },
    { id: 1011001, n: "山姆", maps: [100000101, 100000102], shop: [{ id: 1302000, pr: 100, s: "武器" }] },
    { id: 9000000, n: "路人", maps: [] },
  ];
  const names: Record<number, string> = { 1020000: "楓葉村東郊平原", 100000101: "弓箭手村武器店", 100000102: "弓箭手村防具店" };
  const rows = npcListRows(npcs, id => names[id]);
  const none = { shop: false, quest: false };
  it("列：第一張圖名、還有幾張、有沒有店、任務", () => {
    expect(rows.find(row => row.id === 1011001)).toMatchObject({ n: "山姆", at: "弓箭手村武器店", more: 1, shop: true, quest: false });
    expect(rows.find(row => row.id === 12100)).toMatchObject({ img: true, at: "楓葉村東郊平原", more: 0, quest: true });
    expect(rows.find(row => row.id === 9000000)?.at).toBeUndefined();
  });
  it("搜名字、所在地圖", () => {
    expect(rows.filter(row => npcMatches(row, "麥加", none)).map(row => row.id)).toEqual([12100]);
    expect(rows.filter(row => npcMatches(row, "防具店", none)).map(row => row.id)).toEqual([1011001]);
    expect(rows.filter(row => npcMatches(row, "", none))).toHaveLength(3);
  });
  it("篩「有賣東西」只剩有店的、「有任務」只剩有任務的", () => {
    expect(rows.filter(row => npcMatches(row, "", { shop: true, quest: false })).map(row => row.id)).toEqual([1011001]);
    expect(rows.filter(row => npcMatches(row, "", { shop: false, quest: true })).map(row => row.id)).toEqual([12100]);
    expect(rows.filter(row => npcMatches(row, "", { shop: true, quest: true }))).toHaveLength(0);
  });
  it("只有過期活動店的 NPC 不算「有賣東西」", () => {
    const vendor: AtlasNpc = { id: 9402818, n: "行商人", maps: [], shop: [{ id: 2001001, pr: 1, u: "萬聖節硬幣", e: "2026-11-11T23:59+08:00", s: "藥水" }] };
    expect(npcListRows([vendor], () => undefined, Date.parse("2026-10-24T12:00:00+08:00"))[0].shop).toBe(true);
    expect(npcListRows([vendor], () => undefined, Date.parse("2026-11-12T00:00:00+08:00"))[0].shop).toBe(false);
  });
});

describe("mapHref／npcHref（別頁連到地圖頁、NPC 頁）", () => {
  const index = { maps: [1000000, 1020000], npcs: [12100] };

  it("圖在 index 裡連地圖頁", () => {
    expect(mapHref(1020000, index)).toBe("/db/maps/1020000");
  });

  it("不在 index、或 index 還沒載到，照舊連帶路", () => {
    expect(mapHref(1030000, index)).toBe("/go?to=1030000");
    expect(mapHref(1020000, null)).toBe("/go?to=1020000");
  });

  it("NPC 在 index 裡連 NPC 頁，不在就沒有連結", () => {
    expect(npcHref(12100, index)).toBe("/db/npcs/12100");
    expect(npcHref(9999999, index)).toBeUndefined();
    expect(npcHref(12100, null)).toBeUndefined();
  });
});

describe("mobCountNote", () => {
  it("有位置的怪寫同時在場，沒位置的野王寫定時出現", () => {
    expect(mobCountNote({ p: [[10, 20]] })).toBe("同時在場");
    expect(mobCountNote({ p: [] })).toBe("定時出現");
  });

  it("數量是舊版資料補的（客戶端只有圖鑑標註）寫參考舊版資料", () => {
    expect(mobCountNote({ p: [], ref: 1 })).toBe("同時在場・參考舊版資料");
  });
});
