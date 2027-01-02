import { describe, expect, it } from "vitest";
import { PLANNED_LEVEL } from "@/lib/jobs";
import { LEVEL_CAP } from "@/lib/profile";
import {
  bandOf, bandsFor, fitLevel, groupQuests, isIslandMap, levelFraction, longRunQuests, onIsland, prepMaterials,
  questReachable, recFromPlayers, segmentsToShow, trainingForBand,
} from "@/lib/route-planner";
import { stepsBetween } from "@/lib/skill-plan";
import type { GuideBuild, GuideMustDo, GuideTrain, Monster, Quest } from "@/lib/types";

const monster = (id: number, drops: number[] = []): Monster =>
  ({ id, n: `怪${id}`, lv: 30, exp: 1, hp: 1, pad: 0, pdd: 0, mad: 0, mdd: 0, acc: 0, eva: 0, spd: 0, maps: [], drops }) as Monster;

const quest = (id: string, partial: Partial<Quest>): Quest => ({ id, n: `任務${id}`, cat: "維多利亞島", ...partial });

describe("等級段", () => {
  it("法師第二段從 8 等開始，其他從 10 等", () => {
    expect(bandsFor(200)[1]).toEqual({ from: 8, to: 21 });
    expect(bandsFor(110)[1]).toEqual({ from: 10, to: 21 });
  });

  it("共 12 段：70 以後每 10 級一段，100–120 一段，最後一段 120–150（攻略整理到的等級～等級上限）", () => {
    const bands = bandsFor(110);
    expect(bands).toHaveLength(12);
    expect(bands.slice(7)).toEqual([{ from: 70, to: 80 }, { from: 80, to: 90 }, { from: 90, to: 100 }, { from: 100, to: 120 }, { from: 120, to: 150 }]);
    expect(bands.at(-1)?.from).toBe(PLANNED_LEVEL);
    expect(bands.at(-1)?.to).toBe(LEVEL_CAP);
  });

  it("找出等級所在的段", () => {
    const bands = bandsFor(110);
    expect(bandOf(bands, 35)).toEqual({ from: 30, to: 40 });
    expect(bandOf(bands, 30)).toEqual({ from: 30, to: 40 });
    expect(bandOf(bands, 100)).toEqual({ from: 100, to: 120 });
    expect(bandOf(bands, 119)).toEqual({ from: 100, to: 120 });
    expect(bandOf(bands, 120)).toEqual({ from: 120, to: 150 });
    expect(bandOf(bands, 130)).toEqual({ from: 120, to: 150 });
    expect(bandOf(bands, 150)).toEqual({ from: 120, to: 150 });
    expect(bandOf(bands, 1)).toEqual({ from: 1, to: 10 });
  });

  it("跟這段重疊不到 3 級的攻略段落不算", () => {
    const train = [
      { from: 30, to: 42, name: "火焰之地Ⅱ", v: "community" },
      { from: 40, to: 52, name: "猴子沼澤地Ⅲ", v: "tw" },
    ] as GuideTrain[];
    expect(trainingForBand({ from: 40, to: 50 }, train).map(segment => segment.name)).toEqual(["猴子沼澤地Ⅲ", "火焰之地Ⅱ"]);
    expect(trainingForBand({ from: 41, to: 50 }, train).map(segment => segment.name)).toEqual(["猴子沼澤地Ⅲ"]);
    expect(trainingForBand({ from: 45, to: 46 }, train).map(segment => segment.name)).toEqual(["猴子沼澤地Ⅲ"]);
  });
});

describe("段落詳情列哪幾段攻略", () => {
  const seg = (name: string, from = 30): GuideTrain => ({ from, to: 40, kind: "solo", map: 1, name, mobs: [], why: "", v: "tw", s: [] });

  it("先看職業規則再挑：湊滿 3 段能用的才停，途中被擋的照列（不會把能用的第 4 段擠掉）", () => {
    const [b1, u1, b2, u2, u3, u4] = ["擋1", "可1", "擋2", "可2", "可3", "可4"].map(name => seg(name));
    const blocked = (segment: GuideTrain) => segment.name.startsWith("擋");
    expect(segmentsToShow([b1, u1, b2, u2, u3, u4], blocked).map(segment => segment.name)).toEqual(["擋1", "可1", "擋2", "可2", "可3"]);
  });

  it("一段能用的都沒有時列前 3 段被擋的（下面另外放遊戲資料替代）", () => {
    const all = ["擋1", "擋2", "擋3", "擋4"].map(name => seg(name));
    expect(segmentsToShow(all, () => true).map(segment => segment.name)).toEqual(["擋1", "擋2", "擋3"]);
  });

  it("職業規則的等級：你在的這段用現在等級，其他段用段落起點與攻略起點較高的", () => {
    expect(fitLevel({ from: 30, to: 40 }, seg("x", 31), 35)).toBe(35);
    expect(fitLevel({ from: 30, to: 40 }, seg("x", 31))).toBe(31);
    expect(fitLevel({ from: 30, to: 40 }, seg("x", 25))).toBe(30);
  });
});

describe("經驗換算成幾級", () => {
  it("用該等級升一級所需經驗換算", () => {
    const toNext = Array.from({ length: 100 }, () => 0);
    toNext[35] = 174216;
    expect(levelFraction(24000, 35, toNext)).toBeCloseTo(0.1378, 3);
  });

  it("超過一級時逐級累算，升級後需要的經驗會變多", () => {
    const toNext = [0, 100, 200, 400];
    expect(levelFraction(250, 1, toNext)).toBeCloseTo(1.75, 5);
    expect(levelFraction(700, 1, toNext)).toBeCloseTo(3, 5);
  });

  it("滿等之後不換算", () => {
    const toNext = Array.from({ length: 100 }, () => 1000);
    expect(levelFraction(5000, 100, toNext)).toBe(0);
  });
});

describe("先存材料", () => {
  it("同一道具多個任務要時數量加總，附上會掉的怪", () => {
    const monsters = [monster(1, [900]), monster(2, [900, 901])];
    const quests = [
      quest("a", { needItems: [{ id: 900, n: "尾巴", c: 50 }] }),
      quest("b", { needItems: [{ id: 900, n: "尾巴", c: 50 }, { id: 901, n: "角", c: 10 }] }),
    ];
    expect(prepMaterials(quests, monsters)).toEqual([
      { id: 900, n: "尾巴", c: 100, quests: ["a", "b"], droppers: [1, 2] },
      { id: 901, n: "角", c: 10, quests: ["b"], droppers: [2] },
    ]);
  });
});

describe("長線收集", () => {
  it("同一道具要收 200 個以上才算長線，任務數與經驗加總", () => {
    const quests = [
      quest("a", { minLv: 35, exp: 6000, needItems: [{ id: 900, n: "娃娃", c: 100 }] }),
      quest("b", { minLv: 35, exp: 10000, needItems: [{ id: 900, n: "娃娃", c: 200 }] }),
      quest("c", { minLv: 35, exp: 9000, needItems: [{ id: 901, n: "尾巴", c: 50 }] }),
    ];
    expect(longRunQuests(quests, [monster(7, [900])])).toEqual([
      { id: 900, n: "娃娃", c: 300, exp: 16000, quests: ["a", "b"], droppers: [7] },
    ]);
  });
});

describe("這一段要點的技能", () => {
  const build: GuideBuild = {
    label: "測試",
    main: true,
    v: "tw",
    s: [],
    steps: [
      { id: 1, name: "甲", to: 10 },
      { id: 2, name: "乙", to: 20 },
      { id: 3, name: "丙", to: 30 },
    ],
  };

  it("只列這段點數範圍會碰到的步驟", () => {
    expect(stepsBetween(build, 0, 5).map(step => step.name)).toEqual(["甲"]);
    expect(stepsBetween(build, 5, 15).map(step => step.name)).toEqual(["甲", "乙"]);
    expect(stepsBetween(build, 31, 46).map(step => step.name)).toEqual(["丙"]);
    expect(stepsBetween(build, 60, 70)).toEqual([]);
  });
});

describe("任務線合併", () => {
  it("名稱前有【任務線】標記的合成一組", () => {
    const groups = groupQuests([
      quest("1", { n: "[冒險家的戒指]湯寶寶的特餐①", exp: 50000 }),
      quest("2", { n: "[冒險家的戒指] 生命能量 ①", exp: 30000 }),
      quest("3", { n: "特殊料理2", exp: 24000 }),
    ]);
    expect(groups.map(group => [group.title, group.quests.length, group.exp])).toEqual([
      ["冒險家的戒指", 2, 80000],
      ["特殊料理2", 1, 24000],
    ]);
  });

  it("前置任務串在一起的合成一組，用經驗最高的那個當標題", () => {
    const groups = groupQuests([
      quest("a", { n: "收集100個詛咒娃娃", exp: 6000 }),
      quest("b", { n: "收集200個詛咒娃娃", exp: 10000, pre: ["a"] }),
      quest("c", { n: "收集400個詛咒娃娃", exp: 15000, pre: ["b"] }),
    ]);
    expect(groups.map(group => [group.title, group.quests.length, group.exp])).toEqual([["收集400個詛咒娃娃", 3, 31000]]);
  });

  it("同一個 NPC 給的同名任務（托德的打獵方法有兩個編號、沒有前置相連）算同一條線", () => {
    const todd = { id: 2101, n: "托德", map: 30000 };
    const groups = groupQuests([
      quest("1018", { n: "托德的打獵方法", exp: 10, sNpc: todd }),
      quest("1035", { n: "托德的打獵方法", exp: 30, sNpc: todd }),
      quest("6700", { n: "弓箭手之路", sNpc: { id: 1012100, n: "赫麗娜" } }),
      quest("2078", { n: "弓箭手之路", sNpc: { id: 1, n: "坤" } }),
    ]);
    expect(groups.map(group => [group.title, group.quests.map(item => item.id)])).toEqual([
      ["托德的打獵方法", ["1018", "1035"]],
      ["弓箭手之路", ["6700"]],
      ["弓箭手之路", ["2078"]],
    ]);
  });

  it("彼此的 preNot 都有對方的任務只能選一條，不是一段接一段：自己一組、經驗只算一條、標題列出全部", () => {
    const groups = groupQuests([
      quest("a", { n: "戰士之路", exp: 300, pre: ["p"], preNot: ["b", "c"] }),
      quest("p", { n: "有關轉職的指導", exp: 65 }),
      quest("b", { n: "法師之路", exp: 300, pre: ["p"], preNot: ["a", "c"] }),
      quest("c", { n: "海盜入門", exp: 300, pre: ["p"], preNot: ["a", "b"] }),
    ]);
    expect(groups.map(group => [group.title, group.quests.map(item => item.id), group.exp])).toEqual([
      ["戰士之路／法師之路／海盜入門", ["a", "b", "c"], 300],
      ["有關轉職的指導", ["p"], 65],
    ]);
  });

  it("只有單邊 preNot 的不算選一條（新鮮的牛奶不能接過找回神秘書，但找回神秘書沒有擋它）", () => {
    const groups = groupQuests([
      quest("milk", { n: "新鮮的牛奶", exp: 10, preNot: ["book"] }),
      quest("book", { n: "找回神秘書", exp: 20 }),
    ]);
    expect(groups.map(group => [group.title, group.exp])).toEqual([["新鮮的牛奶", 10], ["找回神秘書", 20]]);
  });

  it("互斥的對象不在這批任務裡（別的職業接不到）就照一般任務算", () => {
    const groups = groupQuests([quest("a", { n: "打手指南", exp: 10, preNot: ["b"] })]);
    expect(groups.map(group => group.key)).toEqual(["chain:a"]);
  });
});

describe("接不接得到", () => {
  const maps = { 100: { zh: "弓箭手村", st: "" }, 200: { zh: "", st: "" } };

  it("起始 NPC 在未開放地圖、或位置不明的任務不推薦", () => {
    expect(questReachable(quest("a", { sNpc: { id: 1, n: "長老", map: 100 } }), maps)).toBe(true);
    expect(questReachable(quest("b", { sNpc: { id: 1, n: "茱麗葉", map: 200 } }), maps)).toBe(false);
    expect(questReachable(quest("c", { sNpc: { id: 1, n: "警衛隊長" } }), maps)).toBe(false);
    expect(questReachable(quest("d", {}), maps)).toBe(true);
  });

  it("初心者 10 等前只在楓之島，之後回不去", () => {
    expect(onIsland(0, 5)).toBe(true);
    expect(onIsland(0, 10)).toBe(false);
    expect(onIsland(100, 12)).toBe(false);
    expect(onIsland(100, 5)).toBe(true);
    expect(onIsland(200, 8)).toBe(false);
    expect(isIslandMap(40000)).toBe(true);
    expect(isIslandMap(100000000)).toBe(false);
  });
});

const mustDoRec = (v: GuideMustDo["v"]): GuideMustDo => ({ q: "3113", chain: [], name: "女神的寵物（艾利傑）", lv: "83", why: "", v, s: [] });

describe("recFromPlayers：必解推薦是不是玩家攻略", () => {
  it("台服實測、社群整理、舊版經驗都是玩家攻略", () => {
    expect((["tw", "community", "legacy"] as const).map(v => recFromPlayers(mustDoRec(v)))).toEqual([true, true, true]);
  });

  it("遊戲資料推出來的（還沒有玩家回報）不是", () => {
    expect(recFromPlayers(mustDoRec("data"))).toBe(false);
  });
});
