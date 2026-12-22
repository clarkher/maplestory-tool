// 練功場（/plan/arena，v3.21）驗收：電腦用鍵盤、手機用觸控，各真的打完一場 60 秒（兩個 Chrome 同時跑，整支約 90 秒）；任何一項沒過 exit 1
// 用法：node scripts/verify/arena-shot.mjs [網址，預設 http://localhost:3000] [輸出資料夾] [DevTools 埠，預設 9641，手機那個 +1]
// 電腦：預設角色、簡易／複雜、改武器攻擊數字跟著變、重新整理還在、不寫傷害計算機的 ms-damage、換按鍵、成績卡、朋友連結
// 手機（375×720、觸控、CPU 慢 4 倍、擋掉 maplestory.io）：不橫捲、按鈕能同時按、每秒幾格、選了紙娃娃載不到也照打
import { chromePort, outDir } from "./config.mjs";
import { sleep, start } from "./harness.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = outDir(process.argv[3], "arena-shot");
const PORT = chromePort(9641, process.argv[4]);
const URL_ = `${BASE}/plan/arena`;
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
};
const HELP = `
  const text = s => document.querySelector(s)?.innerText ?? "";
  const button = t => [...document.querySelectorAll("button")].find(b => b.offsetParent && b.innerText.trim().startsWith(t));
  const until = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 60)); } return null; };
  const hud = n => Number((text('[data-hud="' + n + '"]') || "0").replace(/[^0-9]/g, ""));
  const setNumber = async (label, value) => { const i = document.querySelector('input[aria-label="' + label + '"]'); i.focus(); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(i, String(value)); i.dispatchEvent(new Event("input", { bubbles: true })); await new Promise(r => setTimeout(r, 80)); i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await new Promise(r => setTimeout(r, 250)); };
`;

async function open(name, port) {
  const chrome = await start(`${OUT}/${name}`, port);
  const errors = [];
  chrome.page.listeners.add(m => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200) ?? m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(String(m.params.args[0]?.value ?? "").slice(0, 200));
  });
  return { ...chrome, errors, run: body => chrome.evaluate(`(async () => { ${HELP} ${body} })()`) };
}

async function desk() {
  const c = await open("desk", PORT);
  const size = (width, height) => c.page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  const key = (type, code, value) => c.page.send("Input.dispatchKeyEvent", { type, code, key: value, windowsVirtualKeyCode: { ArrowLeft: 37, ArrowRight: 39, ArrowDown: 40, KeyA: 65, AltLeft: 18, ControlLeft: 17, Space: 32 }[code] });
  await size(1280, 800);
  await c.navigate(URL_);
  await c.run(`localStorage.setItem("ms-damage", '{"keep":1}'); return 1`);
  check("打開就看得到開始打", await c.run(`return !!(await until(() => button("開始打"), 90000))`));
  await sleep(600);
  await c.shot("ready.png");
  check("電腦版不出橫捲", await c.run(`return document.documentElement.scrollWidth <= innerWidth`));

  await c.run(`button("換裝備").click(); await until(() => text("[data-arena-result]")); return 1`);
  const simple = await c.run(`return { now: text("[data-arena-result]"), stats: !!document.querySelector('input[aria-label="幸運"], input[aria-label*="LUK"]'), extra: !!document.querySelector('input[aria-label="其他攻擊"]') }`);
  check("簡易設定只有幾格", !simple.extra, simple.now);
  await c.shot("gear-simple.png");
  await c.run(`await setNumber("武器攻擊", 60); return 1`);
  const edited = await c.run(`return text("[data-arena-result]")`);
  check("改武器攻擊，每下馬上變", edited.includes("改之前") && edited !== simple.now, edited);
  await c.run(`[...document.querySelectorAll('[role="radio"]')].find(b => b.innerText === "複雜設定").click(); await new Promise(r => setTimeout(r, 200)); return 1`);
  const full = await c.run(`return { atk: document.querySelector('input[aria-label="武器攻擊"]').value, extra: !!document.querySelector('input[aria-label="其他攻擊"]') }`);
  check("切到複雜設定，剛改的數值還在、多出能力值那些", full.atk === "60" && full.extra, full);
  await c.shot("gear-full.png");
  for (const [name, file] of [["外觀", "look"], ["怪", "mob"], ["按鍵", "keys"]]) {
    await c.run(`[...document.querySelectorAll('[role="tab"]')].find(b => b.innerText === "${name}").click(); await new Promise(r => setTimeout(r, 900)); return 1`);
    await c.shot(`${file}.png`);
  }
  await c.run(`button("左 Ctrl").click(); await new Promise(r => setTimeout(r, 100)); return 1`);
  await key("rawKeyDown", "KeyA", "a");
  await key("keyUp", "KeyA", "a");
  await sleep(200);
  check("攻擊換成 A 鍵", await c.run(`return !!button("A")`));

  await c.navigate(URL_);
  await c.run(`await until(() => button("開始打"), 30000); button("換裝備").click(); await until(() => document.querySelector('input[aria-label="武器攻擊"]')); return 1`);
  check("重新整理後數值、模式、按鍵都還在", await c.run(`return document.querySelector('input[aria-label="武器攻擊"]').value === "60" && !!document.querySelector('input[aria-label="其他攻擊"]') && JSON.parse(localStorage.getItem("ms-arena-keys")).attack[0] === "KeyA"`));
  check("不動傷害計算機的存檔", await c.run(`return localStorage.getItem("ms-damage") === '{"keep":1}'`));

  const began = Date.now();
  await c.run(`button("用這套打").click(); return 1`);
  await sleep(1200);
  await c.shot("count.png");
  await sleep(2100);
  await key("rawKeyDown", "KeyA", "a");
  let side = "ArrowRight";
  for (let turn = 0; Date.now() - began < 61500; turn++) {
    await key("rawKeyDown", side, side);
    await sleep(500);
    await key("rawKeyDown", "AltLeft", "Alt");
    await sleep(60);
    await key("keyUp", "AltLeft", "Alt");
    await sleep(240);
    if (turn === 9 || turn === 24) await c.shot(`play-${turn}.png`);
    if (turn % 7 === 6) {
      await key("keyUp", side, side);
      side = side === "ArrowRight" ? "ArrowLeft" : "ArrowRight";
    }
  }
  const shown = await c.run(`return !!(await until(() => document.querySelector('[role="dialog"]'), 8000))`);
  const seconds = (Date.now() - began) / 1000;
  await key("keyUp", side, side);
  await key("keyUp", "KeyA", "a");
  await sleep(300);
  await c.shot("result.png");
  const card = await c.run(`return text('[role="dialog"]')`);
  check("鍵盤打完一場，63 秒左右出成績", shown && seconds > 62 && seconds < 67, `${seconds.toFixed(1)} 秒`);
  check("有打死怪、有畫面", /打死 [1-9]/.test(card) && await c.run(`return !!document.querySelector('[role="dialog"] img[src^="data:image"]')`), card.replace(/\n/g, " ").slice(0, 150));

  // 朋友連結
  const href = await c.run(`let got = ""; navigator.clipboard.writeText = async t => { got = t; }; button("傳給朋友比").click(); await new Promise(r => setTimeout(r, 200)); return got.split("\\n").pop()`);
  await c.navigate("about:blank");
  await c.navigate(href);
  const invite = await c.run(`await until(() => button("用他的數值"), 30000); return document.querySelector("[data-arena-phase]").innerText`);
  await c.shot("invite.png");
  await c.run(`button("用他的數值").click(); await new Promise(r => setTimeout(r, 400)); return 1`);
  check("朋友連結：看得到成績、按了才用、可以換回自己的", /朋友 60 秒打死/.test(invite) && await c.run(`return !!button("換回我自己")`), invite.replace(/\n/g, " ").slice(-120));
  check("電腦版沒有程式錯誤", c.errors.length === 0, c.errors.slice(0, 3));
  await c.close();
}

async function phone() {
  const c = await open("phone", PORT + 1);
  await c.page.send("Emulation.setDeviceMetricsOverride", { width: 375, height: 720, deviceScaleFactor: 2, mobile: true });
  await c.page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await c.page.send("Network.enable");
  await c.page.send("Network.setBlockedURLs", { urls: ["*maplestory.io*"] });
  await c.navigate(URL_);
  await c.run(`localStorage.setItem("ms-profile", '{"level":45,"job":100}'); localStorage.setItem("ms-arena-look", "mine|h=30020"); return 1`);
  await c.navigate(URL_);
  check("手機打開就看得到開始打", await c.run(`return !!(await until(() => button("開始打"), 90000))`));
  await sleep(500);
  await c.shot("ready.png");
  check("手機不出橫捲", await c.run(`return document.documentElement.scrollWidth <= innerWidth`), await c.run(`return document.documentElement.scrollWidth`));
  await c.run(`button("換裝備").click(); await until(() => text("[data-arena-result]")); await new Promise(r => setTimeout(r, 300)); return 1`);
  await c.shot("gear.png");
  await c.page.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const began = Date.now();
  await c.run(`button("用這套打").click(); return 1`);
  await sleep(3400);
  const at = await c.run(`const mid = e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }; const g = document.querySelector('[aria-label="左右走"]').getBoundingClientRect(); return { left: { x: g.left + 30, y: g.top + g.height / 2 }, right: { x: g.right - 30, y: g.top + g.height / 2 }, jump: mid(button("跳")), attack: mid(button("攻擊")) }`);
  const touch = (type, points) => c.page.send("Input.dispatchTouchEvent", { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
  await c.run(`window.__f = 0; const n = () => { window.__f++; requestAnimationFrame(n); }; n(); window.__t = performance.now(); return 1`);
  let fps = 0;
  for (let turn = 0; Date.now() - began < 61000; turn++) {
    const go = Math.floor(turn / 5) % 2 ? at.left : at.right;
    await touch("touchStart", [go]);
    await touch("touchStart", [go, at.attack]);
    await sleep(900);
    if (turn === 4) {
      const kills = await c.run(`return { f: window.__f / ((performance.now() - window.__t) / 1000), y: scrollY }`);
      fps = kills.f;
      check("按著按鈕頁面不會捲", kills.y === 0);
      await c.shot("play.png");
    }
    await touch("touchEnd", []);
    await touch("touchStart", [at.jump]);
    await sleep(90);
    await touch("touchEnd", []);
  }
  const shown = await c.run(`return !!(await until(() => document.querySelector('[role="dialog"]'), 12000))`);
  check("觸控打完一場", shown, `${((Date.now() - began) / 1000).toFixed(1)} 秒`);
  await sleep(400);
  await c.shot("result.png");
  const card = await c.run(`return text('[role="dialog"]')`);
  check("手機有打死怪（紙娃娃載不到照樣打）", /打死 [1-9]/.test(card), card.replace(/\n/g, " ").slice(0, 120));
  check("CPU 慢 4 倍還有 50 格以上", fps >= 50, `每秒 ${fps.toFixed(0)} 格`);
  const real = c.errors.filter(line => !/maplestory|Failed to load/.test(line));
  check("手機沒有程式錯誤", real.length === 0, real.slice(0, 3));
  await c.close();
}

const only = process.env.ARENA_ONLY;
const results = await Promise.allSettled([only !== "phone" && desk(), only !== "desk" && phone()].filter(Boolean));
for (const result of results) if (result.status === "rejected") check("腳本中途出錯", false, String(result.reason).slice(0, 400));
console.log(`圖在 ${OUT}`);
process.exit(failed ? 1 : 0);
