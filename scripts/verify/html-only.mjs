// 只留 html 的單獨頁（道具、任務、NPC，v3.23）驗收：站內連過去沒有 404、整頁載得出來、返回後捲動位置還在。約 40 秒；任何一項沒過 exit 1
// 用法：node scripts/verify/html-only.mjs <網址> [輸出資料夾] [DevTools 埠，預設 9671]（要對部署好的網站跑：開發伺服器沒有刪檔，驗不到）
import { chromePort, outDir } from "./config.mjs";
import { sleep, start } from "./harness.mjs";

const BASE = (process.argv[2] ?? "https://maplehelper-dev.pipicards.workers.dev").replace(/\/$/, "");
const c = await start(outDir(process.argv[3], "html-only"), chromePort(9671, process.argv[4]));
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
};
const bad = [];
c.page.listeners.add(m => {
  if (m.method === "Network.responseReceived" && m.params.response.status >= 400 && m.params.response.url.startsWith(BASE)) bad.push(`${m.params.response.status} ${m.params.response.url.slice(BASE.length, BASE.length + 90)}`);
});
await c.page.send("Network.enable");
await c.page.send("Emulation.setDeviceMetricsOverride", { width: 375, height: 720, deviceScaleFactor: 1, mobile: true });
const until = async (expression, ms = 12000) => {
  for (const t = Date.now(); Date.now() - t < ms; await sleep(120)) if (await c.evaluate(expression).catch(() => false)) return true;
  return false;
};
// [從哪頁, 連到哪種]
for (const [from, kind] of [["/db/npcs", "npcs"], ["/db/monsters/100100", "quests"], ["/guides/adventurer-ring", "quests"], ["/db/npcs/1002001", "quests"], ["/db/maps/100000000", "npcs"]]) {
  bad.length = 0;
  await c.navigate(BASE + from);
  const link = `[...document.querySelectorAll('a[href^="/db/${kind}/"]')].filter(a => a.offsetParent)`;
  if (!(await until(`${link}.length > 0`))) {
    check(`${from} → ${kind}`, false, "找不到連結");
    continue;
  }
  // 捲過一輪：會預先載入的連結進到畫面才載
  await c.evaluate(`(async () => { for (let y = 0; y < Math.min(6000, document.body.scrollHeight); y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 90)); } })()`);
  const at = await c.evaluate(`(async () => { const list = ${link}; const a = list[Math.min(list.length - 1, 12)]; a.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(r => setTimeout(r, 500)); const y = scrollY; const href = a.getAttribute("href"); a.click(); return { y, href }; })()`).catch(() => null);
  const there = await until(`location.pathname.startsWith("/db/${kind}/") && !!document.querySelector("h1")`);
  const title = await c.evaluate(`document.querySelector("h1")?.innerText ?? ""`);
  check(`${from} → ${kind}：打得開`, there && title.length > 0 && !/找不到/.test(title), `${at?.href ?? ""} ${title}`);
  await sleep(700);
  await c.evaluate("history.back()").catch(() => {});
  await until(`location.pathname === ${JSON.stringify(from)}`);
  await sleep(1800);
  const y = await c.evaluate("scrollY");
  check(`${from}：返回還在原位`, at !== null && Math.abs(y - at.y) <= 40, `${at?.y} → ${y}`);
  check(`${from}：沒有 404`, bad.length === 0, bad.slice(0, 4));
}
await c.close();
process.exit(failed ? 1 : 0);
