// 練功場 v3.24 驗收：爬繩子、第二招、打空、連殺、聲音、並排比、前幾名、存成圖；電腦跟手機各打滿一場（同時跑，約 85 秒）；任何一項沒過 exit 1
// 用法：node scripts/verify/arena-feel.mjs [網址，預設 http://localhost:3000] [輸出資料夾] [DevTools 埠，預設 9661，手機那個 +1]
import { chromePort, outDir } from "./config.mjs";
import { sleep, start } from "./harness.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = outDir(process.argv[3], "arena-feel");
const PORT = chromePort(9661, process.argv[4]);
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
};
const HELP = `
  const text = s => document.querySelector(s)?.innerText ?? "";
  const button = t => [...document.querySelectorAll("button")].find(b => b.offsetParent && b.innerText.trim().startsWith(t));
  const until = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 60)); } return null; };
`;
const CODE = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, KeyX: 88, KeyZ: 90, Space: 32 };

async function open(name, port, profile, accuracy, alt) {
  const c = await start(`${OUT}/${name}`, port);
  const errors = [];
  c.page.listeners.add(m => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200) ?? m.params.exceptionDetails.text);
  });
  const phone = name === "phone";
  await c.page.send("Emulation.setDeviceMetricsOverride", { width: phone ? 375 : 1280, height: phone ? 667 : 800, deviceScaleFactor: phone ? 2 : 1, mobile: phone });
  if (phone) await c.page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const run = body => c.evaluate(`(async () => { ${HELP} ${body} })()`);
  await c.navigate(`${BASE}/plan/arena`);
  // 上一場放一筆拿別把武器打的：成績卡要並排
  await run(`
    localStorage.setItem("ms-profile", '${JSON.stringify(profile)}');
    localStorage.setItem("ms-arena", JSON.stringify({ job: ${profile.job}, mode: "full", jobs: {}, extras: { ${profile.job}: { accuracy: ${accuracy}, alt: ${alt} } } }));
    const runs = {}; for (const id of [210100,1110100,1210103,2110200,2230101,3230100,3210800,4230103,4230126,5130103,5130101,6130100,7130100,8140000]) runs["${profile.job}-${profile.level}-" + id] = { job: ${profile.job}, level: ${profile.level}, monsterId: id, weaponId: 1302000, power: 17, damage: 777, kills: 1, exp: 9, best: 77, landed: 9 };
    localStorage.setItem("ms-arena-last", JSON.stringify(runs)); localStorage.setItem("ms-arena-best", JSON.stringify(runs)); return 1`);
  await c.navigate(`${BASE}/plan/arena`);
  // 記下有沒有真的發出聲音
  await run(`await until(() => document.body); window.__tones = 0; const old = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { window.__tones++; return old.apply(this, a); }; window.__combo = 0; new MutationObserver(() => { const n = parseInt(text("[data-combo]")); if (n) window.__combo = Math.max(window.__combo, n); }).observe(document.body, { subtree: true, childList: true, characterData: true }); return 1`);
  check(`${name}：看得到開始打`, await run(`return !!(await until(() => button("開始打"), 90000))`));
  await sleep(500);
  // 瀏覽器要真的點到才准發出聲音，不能用 element.click()
  const press = async label => {
    const at = await run(`const b = button("${label}").getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }`);
    for (const type of ["mousePressed", "mouseReleased"]) await c.page.send("Input.dispatchMouseEvent", { type, ...at, button: "left", clickCount: 1 });
  };
  return { ...c, errors, run, press };
}

const kills = {};
async function finish(c, name) {
  check(`${name}：打完出成績`, await c.run(`return !!(await until(() => document.querySelector('[role="dialog"]'), 15000))`));
  await sleep(1100);
  await c.shot("result.png");
  const card = await c.run(`return text('[role="dialog"]').replace(/\\s+/g, " ")`);
  kills[name] = Number(card.match(/打死 (\d+)/)?.[1] ?? 0);
  check(`${name}：成績卡有並排、最長連殺`, /這一場 上一場/.test(card) && /最長連殺/.test(card), card.slice(0, 230));
  await c.run(`document.querySelector('[role="dialog"] summary').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('[role="dialog"] summary').scrollIntoView({ block: "center" }); return 1`);
  await c.shot("top.png");
  check(`${name}：前幾名列得出來`, await c.run(`return document.querySelectorAll('[role="dialog"] ol li').length >= 2`));
  // 存圖：攔下載的那一下，看圖真的畫得出來
  const saved = await c.run(`let got = null; const make = URL.createObjectURL; URL.createObjectURL = b => { got = b; return make(b); }; navigator.canShare = () => false; HTMLAnchorElement.prototype.click = function () {}; button("存成圖").click(); await until(() => got, 6000); if (!got) return null; const image = await createImageBitmap(got); const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(got); }); return { w: image.width, h: image.height, url }`);
  check(`${name}：存成圖`, saved?.w === 1080 && saved?.h === 1350, saved ? `${saved.w}×${saved.h}` : "沒有圖");
  if (saved) (await import("node:fs")).writeFileSync(`${OUT}/${name}/saved.png`, Buffer.from(saved.url.split(",")[1], "base64"));
  check(`${name}：有發出聲音`, await c.run(`return window.__tones > 10`), await c.run(`return window.__tones`));
  check(`${name}：沒有程式錯誤`, c.errors.length === 0, c.errors.slice(0, 3));
  await c.close();
}

async function desk() {
  const c = await open("desk", PORT, { level: 45, job: 110 }, 60, 0);
  const key = (down, code) => c.page.send("Input.dispatchKeyEvent", { type: down ? "rawKeyDown" : "keyUp", code, key: code, windowsVirtualKeyCode: CODE[code] });
  await c.run(`button("換裝備").click(); await until(() => document.querySelector('[aria-label="第二招"]')); await new Promise(r => setTimeout(r, 300)); document.querySelector('[aria-label="第二招"]').scrollIntoView({ block: "center" }); return 1`);
  await c.shot("gear.png");
  const panel = await c.run(`return { alt: document.querySelector('[aria-label="第二招"]').selectedOptions[0].text, acc: text("#arena-panel").match(/打中 \\d+%/)?.[0] }`);
  check("面板有第二招、命中換算成打中幾 %", panel.alt === "普通攻擊" && !!panel.acc, panel);
  const began = Date.now();
  await c.press("用這套打");
  await sleep(3300);
  // 一路往左走、按著上：碰到繩子就抓住往上爬
  await key(true, "ArrowLeft");
  await key(true, "ArrowUp");
  check("走得到繩子", await c.run(`return !!(await until(() => document.querySelector('[data-arena-rope="true"]'), 9000))`));
  await key(false, "ArrowLeft");
  await sleep(900);
  await c.shot("climb.png");
  await sleep(1900);
  await key(false, "ArrowUp");
  await c.shot("up.png");
  // 上面沒有怪：走下平台，往右到有怪的地方
  await key(true, "ArrowRight");
  await sleep(3200);
  let side = "ArrowRight";
  for (let turn = 0; Date.now() - began < 61500; turn++) {
    const move = turn % 6 === 5 ? "KeyX" : "KeyZ";
    await key(true, side);
    await sleep(260);
    await key(true, move);
    await sleep(340);
    if (turn % 5 === 2 && turn < 60) await c.shot(`play-${String(turn).padStart(2, "0")}.png`);
    await sleep(500);
    await key(false, move);
    if (turn % 8 === 7) {
      await key(false, side);
      side = side === "ArrowRight" ? "ArrowLeft" : "ArrowRight";
    }
  }
  await key(false, side);
  const missed = await c.run(`await until(() => document.querySelector('[role="dialog"]'), 9000); return text('[role="dialog"]').match(/打空\\s*(\\d+)/)?.[1] ?? null`);
  check("連殺看得到", await c.run(`return window.__combo >= 2`), await c.run(`return window.__combo`));
  check("命中不夠會打空", Number(missed) > 0, `打空 ${missed} 下`);
  await finish(c, "desk");
}

async function phone() {
  const c = await open("phone", PORT + 1, { level: 60, job: 210 }, 0, 2001004);
  const began = Date.now();
  const quiet = await c.run(`document.querySelector('button[aria-label="聲音"]').click(); await new Promise(r => setTimeout(r, 100)); const off = localStorage.getItem("ms-arena-sound"); document.querySelector('button[aria-label="聲音"]').click(); return { off, on: localStorage.getItem("ms-arena-sound") }`);
  check("聲音關得掉、記得住", quiet.off === "0" && quiet.on === "1", quiet);
  await c.press("開始打");
  await sleep(3400);
  const at = await c.run(`const mid = e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }; const g = document.querySelector('[aria-label="左右走"]').getBoundingClientRect(); return { left: { x: g.left + 30, y: g.top + g.height / 2 }, right: { x: g.right - 40, y: g.top + g.height / 2 }, attack: mid(button("攻擊")), second: mid(button("第二招")), off: mid(button("下去")) }`);
  const touch = (type, points) => c.page.send("Input.dispatchTouchEvent", { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
  // 走到繩子旁邊才出現「往上爬」
  await touch("touchStart", [at.left]);
  const near = await c.run(`const b = await until(() => button("往上爬"), 6000); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }`);
  await touch("touchEnd", []);
  check("手機走到繩子旁邊出現「往上爬」", !!near);
  if (near) {
    await touch("touchStart", [near]);
    await sleep(1500);
    await c.shot("climb.png");
    await sleep(1500);
    await touch("touchEnd", []);
  }
  // 下平台回地面打
  await touch("touchStart", [at.off]);
  await sleep(150);
  await touch("touchEnd", []);
  await sleep(900);
  for (let turn = 0; Date.now() - began < 61500; turn++) {
    const go = Math.floor(turn / 6) % 2 ? at.left : at.right;
    await touch("touchStart", [go]);
    await sleep(250);
    await touch("touchStart", [go, turn % 5 === 4 ? at.second : at.attack]);
    await sleep(450);
    if (turn % 9 === 3) await c.shot(`play-${String(turn).padStart(2, "0")}.png`);
    await sleep(500);
    await touch("touchEnd", []);
  }
  await finish(c, "phone");
  check("手機打得死怪", kills.phone >= 1, `${kills.phone} 隻`);
}

for (const result of await Promise.allSettled([desk(), phone()])) if (result.status === "rejected") check("腳本中途出錯", false, String(result.reason).slice(0, 400));
console.log(`圖在 ${OUT}`);
process.exit(failed ? 1 : 0);
