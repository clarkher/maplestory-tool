// 練功場（v3.21）各職業抽測：六個職業各打幾秒、存一張正在打的畫面，再看真紙娃娃（夜晚主題）、首頁入口卡（約 60 秒；ARENA_PART=1、2 各跑一半，可以同時跑）
// 用法：node scripts/verify/arena-jobs.mjs [網址，預設 http://localhost:3000] [輸出資料夾] [DevTools 埠，預設 9643]
import { chromePort, outDir } from "./config.mjs";
import { sleep, start } from "./harness.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const c = await start(outDir(process.argv[3], "arena-jobs"), chromePort(9643, process.argv[4]));
const PART = process.env.ARENA_PART;
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail}`);
};
const until = async (expr, ms = 15000) => {
  const from = Date.now();
  while (Date.now() - from < ms) {
    if (await c.evaluate(expr)) return true;
    await sleep(80);
  }
  return false;
};
const START = `[...document.querySelectorAll("button")].find(b => b.offsetParent && b.innerText.trim() === "開始打")`;
const key = (type, code, value, vk) => c.page.send("Input.dispatchKeyEvent", { type, code, key: value, windowsVirtualKeyCode: vk });
const play = async (name, url, seconds = 5) => {
  await c.navigate(`${BASE}${url}`);
  await until(`!!(${START})`, 60000);
  await sleep(500);
  await c.evaluate(`${START}.click()`);
  await sleep(3300);
  await key("keyDown", "KeyZ", "z", 90);
  let best = 0;
  for (let i = 0; i < seconds * 2; i++) {
    const [code, vk] = Math.floor(i / 4) % 2 ? ["ArrowLeft", 37] : ["ArrowRight", 39];
    await key("keyDown", code, code, vk);
    await sleep(420);
    await key("keyUp", code, code, vk);
    const damage = Number((await c.evaluate(`document.querySelector('[data-hud="總傷害"]')?.innerText ?? "0"`)).replace(/[^0-9]/g, ""));
    if (damage > best) {
      best = damage;
      await c.shot(`${name}.png`);
    }
  }
  await key("keyUp", "KeyZ", "z", 90);
  check(name, best > 0, `總傷害 ${best}`);
};
await c.page.send("Emulation.setDeviceMetricsOverride", { width: 900, height: 700, deviceScaleFactor: 1, mobile: false });
if (PART !== "2") {
  await c.navigate(`${BASE}/`);
  await until(`!!document.querySelector('a[href="/plan/arena"] img')`);
  await sleep(1200);
  await c.shot("home.png");
}
for (const [name, job, level] of [["hero", 111, 90], ["fire", 211, 90], ["priest", 231, 90], ["ranger", 311, 90], ["hermit", 411, 90], ["bandit", 420, 50]].filter((_, i) => !PART || (i < 3) === (PART === "1"))) await play(name, `/plan/arena?job=${job}&level=${level}`, [420, 111].includes(job) ? 7 : 3);
if (PART !== "1") {
  await c.evaluate(`localStorage.setItem("ms-theme", "dark"), 1`);
  await c.navigate(`${BASE}/plan/avatar?draw=1`);
  await until(`!!document.querySelector('a[href^="/plan/arena?look=1"]')`, 30000);
  await sleep(2500);
  const href = await c.evaluate(`document.querySelector('a[href^="/plan/arena?look=1"]')?.getAttribute("href") ?? ""`);
  check("紙娃娃頁有「穿這套去打怪」", !!href, href);
  if (href) await play("doll", href, 4);
}
console.log(failed ? `${failed} 項沒過` : "全過");
await c.close?.();
process.exit(failed ? 1 : 0);
