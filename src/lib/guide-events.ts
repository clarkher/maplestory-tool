/**
 * 活動的起訖（v3.40）：攻略卡上那行「進行中／已結束＋活動期間」、首頁的活動列、/guides 的排序、萬聖節頁的結束提示都讀這一份，
 * 時間到了自己換，不用再手動改字。
 * 資料寫在兩個地方：一般攻略文 .md 設定區的 eventStart／eventEnd／eventName／eventHint（guide-markdown.ts 讀），
 * 站上攻略頁（萬聖節）寫在 guide-pages.ts 的 event。日期一律照攻略內文或官方公告，查不到就不寫。
 *
 * 日期是台灣時間的「日」：start 那天 00:00 起算、end 那天 23:59:59 為止——攻略寫「到 1/7 23:59」就填 2027-01-07。
 * 「維護後開放」的活動官方沒寫幾點開機，start 只寫到日，當天一早就算開始。
 */
export type GuideEvent = {
  /** YYYY-MM-DD，沒寫＝早就開始了 */
  start?: string;
  /** YYYY-MM-DD，最後一天（含） */
  end: string;
  /** 首頁活動列上的名字（短的）；有寫才會上首頁 */
  name?: string;
  /** 首頁活動列第二行：這篇攻略幫你解決什麼 */
  hint?: string;
};

/** upcoming 還沒開始、on 進行中、lastDay 進行中而且今天是最後一天、ended 結束了 */
export type EventPhase = "upcoming" | "on" | "lastDay" | "ended";

const DAY = 86_400_000;
const dayStart = (date: string) => Date.parse(`${date}T00:00:00+08:00`);

/** 活動結束的那一刻（最後一天的隔天 00:00，台灣時間） */
export const eventEndsAt = (event: Pick<GuideEvent, "end">) => dayStart(event.end) + DAY;

/** 這個時間點是台灣的哪一天（YYYY-MM-DD） */
export const taipeiDate = (ms: number) => new Date(ms + 8 * 3_600_000).toISOString().slice(0, 10);

export function eventPhase(event: Pick<GuideEvent, "start" | "end">, now: number): EventPhase {
  if (now >= eventEndsAt(event)) return "ended";
  if (event.start && now < dayStart(event.start)) return "upcoming";
  return now >= dayStart(event.end) ? "lastDay" : "on";
}

/** 進行中（含最後一天） */
export const eventOn = (event: Pick<GuideEvent, "start" | "end">, now: number) => {
  const phase = eventPhase(event, now);
  return phase === "on" || phase === "lastDay";
};

/** 1/7（不補零） */
export const monthDay = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

/** 首頁活動列、萬聖節頁上那行字（攻略卡 v3.45 起改用 eventStatus＋eventPeriod）。結束後卡片不拿掉（頁面是建置時產的，拿掉會讓下面的東西往上跳），只換字 */
export function eventLabel(event: Pick<GuideEvent, "start" | "end">, now: number): string {
  const phase = eventPhase(event, now);
  if (phase === "upcoming") return `${monthDay(event.start as string)} 開始`;
  if (phase === "lastDay") return "今天最後一天";
  if (phase === "on") return `到 ${monthDay(event.end)}`;
  return "活動已結束，攻略留著參考";
}

/**
 * 攻略卡上的狀態（v3.45）：卡片旁邊另外寫活動期間（eventPeriod），這裡只講現在是哪個階段，兩個字就夠。
 * 首頁活動列沒有地方寫期間，照舊用 eventLabel（到幾號）。
 */
export function eventStatus(event: Pick<GuideEvent, "start" | "end">, now: number): string {
  const phase = eventPhase(event, now);
  if (phase === "upcoming") return "還沒開始";
  if (phase === "lastDay") return "今天最後一天";
  return phase === "on" ? "進行中" : "已結束";
}

/**
 * 活動期間：12/17～12/30（不補零、不寫年，跨年的 11/21～2/17 照寫）；沒寫開始日只寫「到 11/11」。
 * 攻略卡上取代文章日期：活動文結束後還會補內容，卡片掛著更新日（幸福村聖誕 12/30 結束、卡片寫 01/01）看起來像還在辦。
 */
export const eventPeriod = (event: Pick<GuideEvent, "start" | "end">) =>
  event.start ? `${monthDay(event.start)}～${monthDay(event.end)}` : `到 ${monthDay(event.end)}`;

/** 首頁活動列、萬聖節頁「現在進行中的活動」的一列 */
export type EventLink = { href: string; name: string; hint: string; start?: string; end: string };

/** 有寫 name 的活動卡 → 活動列（還沒照時間篩） */
export function eventLinks(cards: ReadonlyArray<{ href: string; event?: GuideEvent }>): EventLink[] {
  return cards.flatMap(({ href, event }) => (event?.name ? [{ href, name: event.name, hint: event.hint ?? "", start: event.start, end: event.end }] : []));
}

/** 快結束的排前面；同一天結束的，比較晚開始的（比較新的）排前面；再一樣照網址，順序才固定 */
export const byEndingSoon = (a: Pick<EventLink, "href" | "start" | "end">, b: Pick<EventLink, "href" | "start" | "end">) =>
  a.end.localeCompare(b.end) || (b.start ?? "").localeCompare(a.start ?? "") || a.href.localeCompare(b.href);

/** 現在進行中的活動，快結束的排前面，最多 limit 個；沒有就是空的（首頁那一列不出現） */
export function ongoingEvents(links: readonly EventLink[], now: number, limit = 2): EventLink[] {
  return links.filter(link => eventOn(link, now)).sort(byEndingSoon).slice(0, limit);
}
