/**
 * 活動的起訖（v3.40）：卡片上那行字、首頁活動列、/guides 排序都照攻略文的活動日期，時間到了自己換。
 * 這支釘三件事：純規則（進行中、最後一天、結束後）、設定區怎麼寫、站上現有活動文在幾個關鍵日子會長怎樣。
 */
import { describe, expect, it } from "vitest";
import { hubOrder, sortCards, type GuideCard } from "@/lib/guide-catalog";
import { eventEndsAt, eventLabel, eventLinks, eventOn, eventPeriod, eventPhase, eventStatus, ongoingEvents, taipeiDate, type EventLink } from "@/lib/guide-events";
import { parseGuide } from "@/lib/guide-markdown";
import { RELATED_RULES } from "@/lib/guide-related";
import { staticEventLinks, staticGuideCards, staticGuideDocs } from "@/lib/static-data";

const at = (iso: string) => Date.parse(iso);
const sheep = { start: "2027-01-01", end: "2027-01-07" };

describe("活動狀態照時間換", () => {
  it("還沒開始：寫幾號開始", () => {
    const now = at("2026-12-31T23:59:59+08:00");
    expect(eventPhase(sheep, now)).toBe("upcoming");
    expect(eventOn(sheep, now)).toBe(false);
    expect(eventLabel(sheep, now)).toBe("1/1 開始");
  });

  it("進行中：寫到幾號（開始那天 00:00 就算）", () => {
    for (const iso of ["2027-01-01T00:00:00+08:00", "2027-01-06T23:59:59+08:00"]) {
      expect(eventPhase(sheep, at(iso)), iso).toBe("on");
      expect(eventOn(sheep, at(iso)), iso).toBe(true);
      expect(eventLabel(sheep, at(iso)), iso).toBe("到 1/7");
    }
  });

  it("最後一天：整天都還算進行中，字換成「今天最後一天」", () => {
    for (const iso of ["2027-01-07T00:00:00+08:00", "2027-01-07T23:59:59+08:00"]) {
      expect(eventPhase(sheep, at(iso)), iso).toBe("lastDay");
      expect(eventOn(sheep, at(iso)), iso).toBe(true);
      expect(eventLabel(sheep, at(iso)), iso).toBe("今天最後一天");
    }
  });

  it("結束後：隔天 00:00 起寫已結束", () => {
    const now = at("2027-01-08T00:00:00+08:00");
    expect(eventPhase(sheep, now)).toBe("ended");
    expect(eventOn(sheep, now)).toBe(false);
    expect(eventLabel(sheep, now)).toBe("活動已結束，攻略留著參考");
    expect(eventEndsAt(sheep)).toBe(now);
  });

  it("沒寫開始日＝早就開始了；日期照台灣時間，不看電腦的時區", () => {
    expect(eventPhase({ end: "2027-02-17" }, at("2020-01-01T00:00:00+08:00"))).toBe("on");
    expect(taipeiDate(at("2026-11-11T23:59:59+08:00"))).toBe("2026-11-11");
    expect(taipeiDate(at("2026-11-11T16:00:00Z"))).toBe("2026-11-12");
  });
});

describe("攻略卡上那行：狀態＋活動期間（v3.45）", () => {
  it("狀態四種：還沒開始、進行中、今天最後一天、已結束", () => {
    expect(eventStatus(sheep, at("2026-12-31T23:59:59+08:00"))).toBe("還沒開始");
    expect(eventStatus(sheep, at("2027-01-01T00:00:00+08:00"))).toBe("進行中");
    expect(eventStatus(sheep, at("2027-01-07T12:00:00+08:00"))).toBe("今天最後一天");
    expect(eventStatus(sheep, at("2027-01-08T00:00:00+08:00"))).toBe("已結束");
  });

  it("期間寫開始～結束，不補零、跨年照寫；沒寫開始日只寫到幾號", () => {
    expect(eventPeriod(sheep)).toBe("1/1～1/7");
    expect(eventPeriod({ start: "2026-11-21", end: "2027-02-17" })).toBe("11/21～2/17");
    expect(eventPeriod({ end: "2026-11-11" })).toBe("到 11/11");
  });
});

describe("首頁活動列：進行中的最多 2 個，快結束的排前面", () => {
  const link = (href: string, start: string | undefined, end: string): EventLink => ({ href, name: href, hint: "h", start, end });
  const links = [link("/teri", "2026-11-21", "2027-02-17"), link("/pass", "2027-01-07", "2027-02-17"), link("/sheep", "2027-01-01", "2027-01-07"), link("/erosion", "2027-01-07", "2027-01-27"), link("/old", undefined, "2026-11-11")];

  it("只列進行中的：還沒開始、結束了的都不列", () => {
    expect(ongoingEvents(links, at("2027-01-02T12:00:00+08:00"), 9).map(l => l.href)).toEqual(["/sheep", "/teri"]);
  });

  it("同一天結束的，比較晚開始的（新的）排前面；超過 2 個只留前 2 個", () => {
    expect(ongoingEvents(links, at("2027-01-07T12:00:00+08:00"), 9).map(l => l.href)).toEqual(["/sheep", "/erosion", "/pass", "/teri"]);
    expect(ongoingEvents(links, at("2027-01-07T12:00:00+08:00")).map(l => l.href)).toEqual(["/sheep", "/erosion"]);
    expect(ongoingEvents(links, at("2027-01-28T12:00:00+08:00")).map(l => l.href)).toEqual(["/pass", "/teri"]);
  });

  it("沒有進行中的就是空的（首頁那幾列不出現）", () => {
    expect(ongoingEvents(links, at("2027-02-18T00:00:00+08:00"))).toEqual([]);
  });

  it("有寫名字的活動卡才會上首頁", () => {
    expect(eventLinks([{ href: "/a", event: { end: "2027-01-07", name: "甲", hint: "乙" } }, { href: "/b", event: { end: "2027-01-07" } }, { href: "/c" }])).toEqual([
      { href: "/a", name: "甲", hint: "乙", start: undefined, end: "2027-01-07" },
    ]);
  });
});

describe("/guides 排序：進行中的活動排最前，其餘新到舊，同一天有固定的順序", () => {
  const card = (href: string, date: string, over: Partial<GuideCard> = {}): GuideCard => ({
    href, title: href, excerpt: "", image: "/a.webp", imageAlt: "", category: "轉職", tags: [], date, ...over,
  });
  const cards = [
    card("/ring", "2027-01-01"),
    card("/sheep", "2027-01-01", { category: "活動", event: sheep }),
    card("/erosion", "2027-01-01", { category: "活動", event: { start: "2027-01-07", end: "2027-01-27" } }),
    card("/sauna", "2026-12-17", { category: "活動", event: { start: "2026-12-17", end: "2027-02-17" } }),
    card("/job", "2027-01-02", { category: "職業攻略" }),
    card("/newbie", "2026-11-01", { category: "新手入門" }),
    card("/halloween", "2026-10-29", { category: "活動", event: { end: "2026-11-11" } }),
  ];
  const order = (now: number) => sortCards(cards, now).map(c => c.href);

  it("1/2：羊年（1/7 結束）、桑那（2/17 結束）排最前；同一天的文章，還沒開始的活動排前面", () => {
    expect(order(at("2027-01-02T12:00:00+08:00"))).toEqual(["/sheep", "/sauna", "/job", "/erosion", "/ring", "/newbie", "/halloween"]);
  });

  it("1/8：羊年結束回到照日期排，侵蝕地帶開始了換它排最前", () => {
    expect(order(at("2027-01-08T00:00:00+08:00"))).toEqual(["/erosion", "/sauna", "/job", "/ring", "/sheep", "/newbie", "/halloween"]);
  });

  it("排過再排一次結果一樣（畫面進來後會照現在的時間再排一次）", () => {
    const now = at("2027-01-02T12:00:00+08:00");
    expect(sortCards(sortCards(cards, now), now)).toEqual(sortCards(cards, now));
    expect(sortCards(sortCards(cards, at("2026-12-01T00:00:00+08:00")), now)).toEqual(sortCards(cards, now));
  });

  it("不給時間＝不看活動，只照日期", () => {
    expect(sortCards(cards).map(c => c.href)).toEqual(["/job", "/ring", "/sheep", "/erosion", "/sauna", "/newbie", "/halloween"]);
  });

  it("卡片牆：大圖是最快結束的活動，其他進行中的接在後面，再來才是新手先看的", () => {
    const now = at("2027-01-02T12:00:00+08:00");
    expect(hubOrder(cards, now, false).map(c => c.href)).toEqual(["/sheep", "/sauna", "/newbie", "/ring", "/erosion", "/halloween", "/job"]);
    // 篩選過：照 sortCards
    expect(hubOrder(cards.filter(c => c.category === "活動"), now, true).map(c => c.href)).toEqual(["/sheep", "/sauna", "/erosion", "/halloween"]);
    expect(hubOrder([], now, false)).toEqual([]);
  });
});

describe("攻略文設定區的活動欄位", () => {
  const doc = (extra: string) => parseGuide("x", `---\ntitle: 楓之谷經典版 x\ndescription: d\ncategory: 活動\npublished: 2027-01-01\nupdated: 2027-01-01\nheroAlt: a\n${extra}---\n內文`);

  it("eventStart、eventEnd、eventName、eventHint 讀成 event", () => {
    expect(doc("eventStart: 2027-01-01\neventEnd: 2027-01-07\neventName: 羊年活動\neventHint: 羊毛球怎麼換\n").event).toEqual({ start: "2027-01-01", end: "2027-01-07", name: "羊年活動", hint: "羊毛球怎麼換" });
    expect(doc("eventEnd: 2027-01-07\n").event).toEqual({ end: "2027-01-07" });
    expect(doc("").event).toBeUndefined();
  });

  it("寫一半、格式不對、開始比結束晚：建置就擋下來", () => {
    expect(() => doc("eventStart: 2027-01-01\n")).toThrow(/eventEnd/);
    expect(() => doc("eventEnd: 1/7\n")).toThrow(/YYYY-MM-DD/);
    expect(() => doc("eventStart: 2027-01-08\neventEnd: 2027-01-07\n")).toThrow(/晚/);
    expect(() => doc("eventEnd: 2027-01-07\neventName: 羊年活動\n")).toThrow(/一起寫/);
  });
});

describe("站上現有的活動文", () => {
  const docs = staticGuideDocs();
  const eventOf = (slug: string) => docs.find(doc => doc.slug === slug)?.event;

  it("起訖照攻略內文（改了內文的日期這裡要跟著改）", () => {
    expect(eventOf("sheep-2027")).toMatchObject({ start: "2027-01-01", end: "2027-01-07" });
    expect(eventOf("erosion-zone")).toMatchObject({ start: "2027-01-07", end: "2027-01-27" });
    expect(eventOf("endless-journey-pass")).toMatchObject({ start: "2027-01-07", end: "2027-02-17" });
    expect(eventOf("exp-sauna-1217")).toMatchObject({ start: "2026-12-17", end: "2027-02-17" });
    expect(eventOf("teri-gift-2026")).toMatchObject({ start: "2026-11-21", end: "2027-02-17" });
    expect(eventOf("christmas-1217")).toEqual({ start: "2026-12-17", end: "2026-12-30" });
    // 楓葉商會：打幣到 12/9、換東西到 12/16 23:59（活動算到能換的最後一天）
    expect(eventOf("maple-leaf-shop")).toEqual({ start: "2026-11-19", end: "2026-12-16" });
    expect(eventOf("maple-leaf-weapon-jobs")).toEqual({ start: "2026-11-19", end: "2026-12-16" });
  });

  it("幸福村聖誕（12/17～12/30）：文章 1/1 更新過，1/2 卡片要寫已結束跟活動期間，不是 01/01", () => {
    const christmas = eventOf("christmas-1217")!;
    const now = at("2027-01-02T12:00:00+08:00");
    expect(docs.find(doc => doc.slug === "christmas-1217")?.updated).toBe("2027-01-01");
    expect(`${eventStatus(christmas, now)} ${eventPeriod(christmas)}`).toBe("已結束 12/17～12/30");
  });

  it("分類是「活動」的攻略文都寫了活動日期", () => {
    expect(docs.filter(doc => doc.category === "活動" && !doc.event).map(doc => doc.slug)).toEqual([]);
  });

  it("文末推薦的到期時間（RELATED_RULES 的 until）跟活動結束是同一刻，兩邊不會各寫各的", () => {
    for (const doc of docs) {
      const until = RELATED_RULES[`/guides/${doc.slug}`]?.until;
      if (doc.event && until) expect(Date.parse(until), doc.slug).toBe(eventEndsAt(doc.event));
    }
  });

  it("首頁活動列在幾個關鍵日子：1/2 羊年＋桑那、1/7 羊年最後一天＋侵蝕地帶、1/8 起侵蝕地帶＋通行證、2/18 起沒有", () => {
    const links = staticEventLinks();
    const rows = (iso: string) => ongoingEvents(links, at(iso)).map(link => `${link.href}｜${eventLabel(link, at(iso))}`);
    expect(rows("2027-01-02T12:00:00+08:00")).toEqual(["/guides/sheep-2027｜到 1/7", "/guides/exp-sauna-1217｜到 2/17"]);
    expect(rows("2027-01-07T12:00:00+08:00")).toEqual(["/guides/sheep-2027｜今天最後一天", "/guides/erosion-zone｜到 1/27"]);
    expect(rows("2027-01-08T00:00:00+08:00")).toEqual(["/guides/erosion-zone｜到 1/27", "/guides/endless-journey-pass｜到 2/17"]);
    expect(rows("2027-01-28T00:00:00+08:00")).toEqual(["/guides/endless-journey-pass｜到 2/17", "/guides/exp-sauna-1217｜到 2/17"]);
    expect(rows("2027-02-18T00:00:00+08:00")).toEqual([]);
    // 上首頁的都有短名跟一句說明，沒有 emoji
    for (const link of links) {
      expect(link.name.length, link.href).toBeGreaterThan(0);
      expect(link.hint.length, link.href).toBeGreaterThan(0);
      expect(`${link.name}${link.hint}`, link.href).not.toMatch(/[\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u{1F000}-\u{1FAFF}]/u);
    }
  });

  it("/guides 第一張：1/2 是羊年活動，1/8 是侵蝕地帶；活動都結束後回到最新的文章", () => {
    expect(staticGuideCards(at("2027-01-02T12:00:00+08:00"))[0].href).toBe("/guides/sheep-2027");
    expect(staticGuideCards(at("2027-01-08T00:00:00+08:00"))[0].href).toBe("/guides/erosion-zone");
    // 結束的活動不會排到最新的文章前面
    const feb = staticGuideCards(at("2027-03-01T00:00:00+08:00"));
    expect(feb.slice(0, 5).some(card => card.event && card.date < feb[0].date)).toBe(false);
    // 要算 37 篇職業文的卡片（計算表），整包一起跑時比較慢
  }, 120_000);
});
