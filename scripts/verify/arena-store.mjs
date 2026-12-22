// 練功場（v3.21）存檔與連結驗收：攻略連結不蓋掉自己的數值、換職業記得住、朋友連結（同分頁貼、選自己的會換成同一隻怪、處理完不再問）、橫放手機（約 40 秒）
// 用法：node scripts/verify/arena-store.mjs [網址，預設 http://localhost:3000] [輸出資料夾] [DevTools 埠，預設 9647]
import { chromePort, outDir } from "./config.mjs";
import { sleep, start } from "./harness.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const c = await start(outDir(process.argv[3], "arena-store"), chromePort(9647, process.argv[4]));
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
};
const run = body => c.evaluate(`(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const button = t => [...document.querySelectorAll("button")].find(b => b.offsetParent && b.innerText.trim().startsWith(t));
  const until = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await wait(60); } return null; };
  const input = () => document.querySelector('input[aria-label="武器攻擊"], input[aria-label="武器魔攻"], input[aria-label="武器魔法攻擊"]');
  const gear = async () => { (await until(() => button("換裝備"))).click(); await until(input); };
  const setAtk = async v => { const i = input(); i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, String(v)); i.dispatchEvent(new Event("input", { bubbles: true })); await wait(80); i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await wait(250); };
  const stored = () => JSON.parse(localStorage.getItem("ms-arena") ?? "{}");
  ${body} })()`);
const go = async path => {
  await c.navigate("about:blank");
  await c.navigate(`${BASE}${path}`);
  await run(`return !!(await until(() => button("換裝備"), 60000))`);
  await sleep(300);
};
await c.page.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false });
await go("/plan/arena?job=200&level=60");
await run(`await gear(); await setAtk(77); return 1`);
check("沒存過的職業從連結來：照常存", (await run(`return stored().jobs?.[200]?.groups[0].weaponAtk`)) === 77);
await go("/plan/arena?job=200&level=45");
const trial = await run(`await gear(); const s = document.querySelector('select[aria-label="技能"]'); [...document.querySelectorAll('[role="radio"]')].find(b => b.innerText === "複雜設定").click(); await wait(200); await setAtk(33); return { level: stored().jobs[200].groups[0].level, atk: stored().jobs[200].groups[0].weaponAtk, note: document.querySelector("#arena-panel")?.innerText.includes("不會蓋掉") }`);
check("攻略連結是別的等級：改了也不蓋掉自己存的", trial.level === 60 && trial.atk === 77 && trial.note, trial);
await run(`const s = document.querySelector('select[aria-label="職業"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, "300"); s.dispatchEvent(new Event("change", { bubbles: true })); await wait(300); return 1`);
await go("/plan/arena");
check("換職業後重開還在那個職業", await run(`return !!(await until(() => document.body.innerText.includes("弓箭手 ")))`), await run(`return stored().job`));
// 朋友連結：同一個分頁貼上（只有 # 變）
const hash = "#j=400&l=25&k=4001344.20&m=1210103&w=1472004&s=4.50.4.87&x=0&b=1&r=12.3000.300.20.312&a=30&n=2070000&v=4001344-20";
await run(`location.hash = ${JSON.stringify(hash)}; return 1`);
check("同分頁貼朋友連結會問", await run(`return !!(await until(() => button("用他的數值"), 4000))`));
const mine = await run(`button("用我自己的").click(); await wait(500); return { ask: document.querySelector("[data-arena-phase]").innerText, hash: location.hash, monster: stored().jobs[300]?.shared.monsterId }`);
check("選自己的：換成朋友打的那隻怪、網址的 # 清掉", mine.monster === 1210103 && mine.hash === "" && mine.ask.includes("藍水靈"), mine);
await go(`/plan/arena${hash}`);
const theirs = await run(`(await until(() => button("用他的數值"))).click(); const early = !!button("開始打") && !document.querySelector("[data-arena-phase]").innerText.includes("盜賊 25 等・"); await until(() => button("開始打")); return { early, text: document.querySelector("[data-arena-phase]").innerText.replace(/\\n+/g, " "), job: stored().job, thief: !!stored().jobs[400] }`);
check("用朋友的數值：不寫進自己的存檔", !theirs.early && theirs.job === 300 && !theirs.thief && theirs.text.includes("盜賊 25 等"), theirs);
await c.shot("friend.png");
await c.page.send("Emulation.setDeviceMetricsOverride", { width: 667, height: 330, deviceScaleFactor: 2, mobile: true });
await sleep(600);
const land = await run(`const b = button("換回我自己"); b.scrollIntoView({ block: "nearest" }); const r = b.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight }`);
check("橫放手機按得到最下面那顆", land.bottom <= land.h && land.top > 0, land);
await c.shot("landscape.png");
await run(`button("開始打").click(); await wait(4500); return 1`);
await c.shot("landscape-play.png");
console.log(failed ? `${failed} 項沒過` : "全過");
await c.close?.();
process.exit(failed ? 1 : 0);
