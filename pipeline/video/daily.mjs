/**
 * 每日影片（v2.35，11/17 使用者「一天至少 2 長片 6 短片」照推薦）：做隔天要公開的一批，排程公開，加進官網影片區。
 * 一天：「在哪打」1 集＋「怎麼去」1 集（各有正片＋短影音），另外各 1 個題目只做短影音 → 2 長 4 短（6 支）。
 * v2.42（11/19 使用者「公告優先，每日縮量」）：YouTube 一天大約只給傳 10 支（11/19 撞到 uploadLimitExceeded），縮成 2 長 4 短（一天 6 支），留 4 支給官網公告片（一則 2 支）。
 * 題目照 series/topics.mjs 的順序挑還沒做過的；做過的從頻道上傳過的片說明欄 utm_campaign 認，不另外存狀態。
 * 上傳失敗：額度用完、連不上就整班停，沒傳上去的題目下一班會再挑到；只是這支的標題或說明被退（v2.64）就換同一時段的下一個題目、後面照做。兩種都讓排程變紅燈。
 * 同一晚會跑兩班（Cloudflare 21:30＋GitHub 備援）：第二班從頻道認出那天哪些時段已經有片，只補缺的（v2.65）。
 * 用法：node pipeline/video/daily.mjs [--date 2026-11-18] [--dry-run] [--no-site]
 *   --date：哪一天公開（台灣時間，預設明天）；--dry-run：讀頁面、寫稿、檢查標題跟說明合不合 YouTube 規定，不配音不上傳；--no-site：不開官網影片區的 PR。
 * 官網影片區（v3.39）：PR 開了自己檢查過就合進 dev（測試機當晚看得到），不佔版號；合不進去紅燈，下一班會把卡著的一起帶進來。正式機要等 dev release 到 main。
 * 環境變數：YT_CLIENT_ID／YT_CLIENT_SECRET／YT_REFRESH_TOKEN、AZURE_OPENAI_KEY、INWORLD_API_KEY、
 *   GH_TOKEN（開 PR、合進 dev 用；沒有就不開）、VIDEO_OUT（產物資料夾）。要有 Chrome、ffmpeg、npx、git、gh。
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { getAccessToken, uploadVideo, setThumbnail, parseYoutubeTxt, shortsTitle, youtubeFromEnv, youtubeProblems, isVideoRejected } from "./lib/youtube.mjs";
import { mobTopics, goTopics, nextTopics, MADE_BY_HAND } from "./series/topics.mjs";
import { draftTopic, makeTopic } from "./series/make.mjs";
import { youtubeText } from "./make.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const SERIES_TAGS = ["楓之谷經典版", "楓谷幫手", "新楓之谷", "楓之谷攻略"];

/** 公開時間（台灣時間）：正片跟它的短影音一起出；只有短影音的錯開 */
export const SLOTS = { full: ["12:00", "19:00"], shorts: ["09:00", "21:00"] };
export const twIso = (date, hhmm) => new Date(`${date}T${hhmm}:00+08:00`).toISOString();

/** 台灣時間的明天（YYYY-MM-DD） */
export function tomorrowTw(now = Date.now()) {
  return new Date(now + 8 * 3600_000 + 86400_000).toISOString().slice(0, 10);
}

/**
 * 這一班要做哪一天：照理 21:30 跑、做明天；但 GitHub 排程曾晚 8 小時（11/18 晚上的班 11/19 05:30 才跑），
 * 用「現在」算明天會整天跳過 → 往回推 12 小時再算（中午以前跑都算今天）
 */
export function targetDateTw(now = Date.now()) {
  return tomorrowTw(now - 12 * 3600_000);
}

/** 公開時間已經過了（或 20 分鐘內）就不排程、傳好直接公開；YouTube 不收過去的排程時間 */
export function publishTime(at, now = Date.now()) {
  return Date.parse(at) > now + 20 * 60_000 ? at : null;
}

/** 配音點數／額度用完：換題目也沒用，整班停下來 */
export const isOutOfCredit = (msg) => /\b(402|429)\b|no credits|quota/i.test(String(msg));

/** 說明欄裡的 utm_campaign=mob-123 / go-456 → 做過的題目 */
export function doneFromDescriptions(descs) {
  const done = new Set(MADE_BY_HAND);
  for (const d of descs) for (const m of String(d).matchAll(/utm_campaign=((?:mob|go)-\d+)/g)) done.add(m[1]);
  return done;
}

/** 官網影片區（src/lib/videos.ts）已經有的題目：頻道上傳清單會漏，多一個來源，漏了也不會重做 */
export function doneFromSite(src) {
  const done = new Set();
  for (const m of String(src).matchAll(/href: "\/(go\?to=|db\/monsters\/)(\d+)/g)) done.add(`${m[1].startsWith("go") ? "go" : "mob"}-${m[2]}`);
  return done;
}

/** 工具連結 → 題目（go-123／mob-456）；不是每日影片那兩種連結回 undefined */
export const topicOf = (href) => [...doneFromSite(`href: ${JSON.stringify(String(href))}`)][0];

/**
 * 影片區清單的原文：這台機器上的那份，加上 dev 上的那份（v3.42）。
 * 排程跑的是 main，每日影片是先合進 dev、release 才到 main——只看本機那份，頻道清單漏讀時擋不住最近幾天做過的題目。
 */
export function siteLists(repo = REPO) {
  const out = [];
  try { out.push(readFileSync(join(repo, "src/lib/videos.ts"), "utf8")); } catch {}
  try {
    const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26 });
    git("fetch", "-q", "origin", "dev");
    out.push(git("show", "origin/dev:src/lib/videos.ts"));
  } catch {}
  return out;
}

/** 這一天要做什麼：full＝正片＋短影音、shorts＝只有短影音，各配好公開時間 */
export function planDay(date, done, { mobs = mobTopics(), gos = goTopics() } = {}) {
  // 還沒做過的全部當候選：題目不適合做時一路往後找（v2.65 以前只拿前 6 個，全不適合時段就空著）
  const m = nextTopics(mobs, done);
  const g = nextTopics(gos, done);
  return {
    full: [
      { cands: g, at: twIso(date, SLOTS.full[0]) },
      { cands: m, at: twIso(date, SLOTS.full[1]) },
    ],
    shorts: [
      { cands: m, at: twIso(date, SLOTS.shorts[0]) },
      { cands: g, at: twIso(date, SLOTS.shorts[1]) },
    ],
  };
}

/** 頻道上傳過的每一支（id、snippet、status；排程中還沒公開的也有） */
export async function channelVideos(token, fetcher = fetch) {
  const get = async (path) => {
    const r = await fetcher(`https://www.googleapis.com/youtube/v3/${path}`, { headers: { authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`YouTube 讀頻道 ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };
  const ch = await get("channels?part=contentDetails&mine=true");
  const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) throw new Error("讀不到頻道的上傳清單");
  // YouTube 的上傳清單換頁會重疊、擠掉幾支（11/25：共 73 支，兩頁 73 列裡 5 支重複、5 支不見，黑木妖等被當沒做過）→
  // 拿到的不重複支數不到總數，就換一頁幾支再讀一輪，邊界錯開補齊
  const found = new Set();
  let total = 0;
  for (const size of [50, 37, 23, 11]) {
    let page = "";
    do {
      const j = await get(`playlistItems?part=contentDetails&maxResults=${size}&playlistId=${uploads}${page ? `&pageToken=${page}` : ""}`);
      for (const it of j.items ?? []) if (it.contentDetails?.videoId) found.add(it.contentDetails.videoId);
      total = j.pageInfo?.totalResults ?? total;
      page = j.nextPageToken ?? "";
    } while (page);
    if (found.size >= total) break;
  }
  if (found.size < total) console.warn(`頻道共 ${total} 支，只讀到 ${found.size} 支`);
  const ids = [...found];
  const out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const j = await get(`videos?part=snippet,status&maxResults=50&id=${ids.slice(i, i + 50).join(",")}`);
    out.push(...(j.items ?? []));
  }
  return out;
}

/**
 * 這一天哪些時段已經有片了（回傳 at 的集合）。同一晚會跑兩班（Cloudflare 21:30、GitHub 備援晚幾小時），
 * 第二班的機器上沒有第一班的 made.json，只能從頻道認：那天（台灣時間）要公開或已經公開的每日影片，
 * 題目種類（mob／go）加上「有正片／只有短影音」剛好對到一個時段。
 * 不比幾點幾分：時段過了才傳的會直接公開，時間對不上。
 */
export function filledSlots(date, videos) {
  const topics = new Map();
  for (const v of videos) {
    const key = String(v.snippet?.description ?? "").match(/utm_campaign=((?:mob|go)-\d+)/)?.[1];
    if (!key) continue;
    const time = v.status?.publishAt ?? (v.status?.privacyStatus === "private" ? null : v.snippet?.publishedAt);
    const day = time ? new Date(Date.parse(time) + 8 * 3600_000).toISOString().slice(0, 10) : null;
    const t = topics.get(key) ?? { kind: key.split("-")[0], main: false, days: { main: [], shorts: [] } };
    const isShorts = /#Shorts\s*$/i.test(v.snippet?.title ?? "");
    if (!isShorts) t.main = true;
    t.days[isShorts ? "shorts" : "main"].push(day);
    topics.set(key, t);
  }
  const slot = { go: { full: SLOTS.full[0], shorts: SLOTS.shorts[1] }, mob: { full: SLOTS.full[1], shorts: SLOTS.shorts[0] } };
  const filled = new Set();
  for (const t of topics.values()) {
    if (t.days.main.includes(date)) filled.add(twIso(date, slot[t.kind].full));
    else if (!t.main && t.days.shorts.includes(date)) filled.add(twIso(date, slot[t.kind].shorts));
  }
  return filled;
}

/** 這一天還缺的時段 */
export function missingJobs(plan, filled) {
  return [...plan.full.map((p) => ({ ...p, shortsOnly: false })), ...plan.shorts.map((p) => ({ ...p, shortsOnly: true }))]
    .filter((j) => !filled.has(j.at));
}

/** videos.ts 的 EPISODES 裡一筆一筆的原文（照檔案裡的順序） */
export function episodeBlocks(src) {
  const start = String(src).indexOf("export const EPISODES");
  const end = start < 0 ? -1 : src.indexOf("\n];", start);
  if (end < 0) return [];
  return src.slice(src.indexOf("\n", start) + 1, end + 1).match(/  \{\n[\s\S]*?\n  \},\n/g) ?? [];
}

/** 一筆裡的 YouTube id（正片、短影音） */
export const blockIds = (block) => [...String(block).matchAll(/\n    (?:main|shorts): "([^"]*)"/g)].map((m) => m[1]);

/**
 * 合進 dev 之前自己先檢查（機器人用 github.token 開的 PR 不會觸發「測試」那條 workflow，沒有人幫忙擋）：
 * 跟 src/lib/__tests__/videos.test.ts 同一套——id 11 碼、不重複、每支都有封面；原本有的集數不能不見
 * （v2.97、v3.02 手動併 PR 解衝突時各掉過幾集，到 v3.36 才發現）。回傳哪裡不對，空的＝可以合。
 */
export async function siteProblems(wt, before = []) {
  const f = join(wt, "src/lib/videos.ts");
  const src = readFileSync(f, "utf8");
  const start = src.indexOf("export const EPISODES");
  const end = start < 0 ? -1 : src.indexOf("\n];", start);
  if (end < 0) return ["videos.ts 找不到 EPISODES"];
  const blocks = episodeBlocks(src);
  const bad = [];
  // 清單裡除了一筆一筆的 { … }, 不能有別的東西（合併衝突的記號、寫到一半的）
  if (blocks.join("") !== src.slice(src.indexOf("\n", start) + 1, end + 1)) bad.push("EPISODES 裡有不是一筆一筆的內容");
  const seen = new Set();
  for (const b of blocks) {
    const ids = blockIds(b);
    const title = b.match(/\n    title: (".*"),\n/)?.[1] ?? "（沒標題）";
    if (!ids.length) bad.push(`${title} 沒有影片 id`);
    if (Number.isNaN(Date.parse(b.match(/\n    publishAt: "([^"]*)"/)?.[1] ?? ""))) bad.push(`${title} 公開時間不對`);
    for (const id of ids) {
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) bad.push(`${title} 的 id「${id}」不是 11 碼`);
      else if (seen.has(id)) bad.push(`${id} 重複`);
      else {
        const webp = join(wt, "public/videos", `${id}.webp`);
        if (!existsSync(webp) || !statSync(webp).size) bad.push(`${id} 沒有封面`);
      }
      seen.add(id);
    }
  }
  for (const id of before) if (!seen.has(id)) bad.push(`原本有的 ${id} 不見了`);
  // Node 讀得懂 TypeScript 的版本（22.18 起）再真的載一次：語法壞了、筆數對不上都會在這裡現形
  if (!bad.length && process.features?.typescript) {
    try {
      const mod = await import(`${pathToFileURL(f).href}?check=${Date.now()}-${Math.random()}`);
      if (mod.EPISODES?.length !== blocks.length) bad.push(`videos.ts 載進來 ${mod.EPISODES?.length} 筆，原文 ${blocks.length} 筆`);
    } catch (e) {
      bad.push(`videos.ts 載不進來：${String(e.message).split("\n")[0]}`);
    }
  }
  return bad;
}

/** 影片區封面：成片 1.5 秒那格存 webp（跟 scripts/video-covers.mjs 同規格） */
const videoCover = (mp4, out, size) =>
  execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", "1.5", "-i", mp4, "-frames:v", "1", "-vf", `scale=${size}`, "-c:v", "libwebp", "-quality", "80", out]);

const filesOf = (out) => ({ main: join(out, "main.mp4"), shorts: join(out, "shorts.mp4"), site: join(out, "site.json") });

const DAILY_BRANCH = "feat/daily-videos-";
const MERGE_TRIES = 3;

/**
 * 官網影片區：videos.ts 加這批（made 每筆要有 out＝產物資料夾），另開 git worktree、產封面、開 PR 到 dev，
 * 自己檢查過（siteProblems）就直接合進 dev、刪分支；不動目前的工作樹。
 *
 * v3.39：以前只開 PR 不合、每個 PR 還各佔一個 vX.YY。機器人開的 PR 不會跑檢查，也沒有人會去按合併，
 * 12/6～1/2 堆了 23 個（每個都改 videos.ts 同一個位置，合一個其他的就衝突），站上整整四週沒有新片。現在：
 *  - 標題、commit 用「video:」開頭，不佔版號（跟資料自動更新的「data:」一樣）
 *  - 開了就合（gh pr merge --squash --admin，跟 data-refresh.yml 同一招）；剛開的 PR GitHub 還沒算好能不能合，會重試
 *  - 合不進去：PR 留著、回報沒合成（排程紅燈）。同一晚第二班接在同一條分支、同一個 PR 上再合一次（不 push -f，11/23、11/24 各漏過片）
 *  - v3.42：站上已經有的題目（同一隻怪、同一個目的地）不列第二支
 *  - 別天卡著沒合的每日影片 PR：這班從最新的 dev 開，把它們的集數跟封面一起帶進來，合完關掉舊 PR、刪舊分支——
 *    最多只會有一個開著，不會再一天堆一個
 * 回傳 { url, merged, added, carried }；沒有新的集數回 null。
 */
export async function addToSite(made, {
  date, log = console.log, repo = REPO, cover = videoCover,
  gh = (args) => execFileSync("gh", args, { cwd: repo, encoding: "utf8" }),
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  if (!made.length) return null;
  const br = `${DAILY_BRANCH}${date}`;
  const wt = join(tmpdir(), `maplehelper-site-${date}-${Date.now()}`);
  const root = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const fetchBranch = (name) => root("fetch", "-q", "origin", `+refs/heads/${name}:refs/remotes/origin/${name}`);
  const why = (e) => String(e.stderr || e.message).trim().split("\n")[0].slice(0, 160);
  root("fetch", "-q", "origin", "dev");
  let base = "origin/dev";
  if (root("ls-remote", "--heads", "origin", br).trim()) {
    fetchBranch(br);
    // 已經合進 dev 的舊分支就從 dev 開（推上去還是往前走，不用 -f）
    if (root("rev-list", "--count", `origin/dev..origin/${br}`).trim() !== "0") base = `origin/${br}`;
  }
  root("worktree", "add", "-q", "-B", br, wt, base);
  const git = (...a) => execFileSync("git", a, { cwd: wt, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    const f = join(wt, "src/lib/videos.ts");
    let s = readFileSync(f, "utf8");
    const before = episodeBlocks(s).flatMap(blockIds);
    const have = new Set(before);
    // 站上已經有的題目：重做的（11/23～11/25 頻道清單漏讀，五題各做了兩次）不列第二支
    const topics = doneFromSite(s);
    const entries = [];
    const added = [];
    for (const v of made) {
      if (!v.shorts || have.has(v.shorts)) continue;
      const files = filesOf(v.out);
      const site = JSON.parse(readFileSync(files.site, "utf8"));
      const topic = topicOf(site.tool.href);
      if (topic && topics.has(topic)) {
        log(`${v.title} 站上已經有同一題（${topic}），不再列`);
        continue;
      }
      if (topic) topics.add(topic);
      const lines = [
        "  {",
        `    title: ${JSON.stringify(site.title)},`,
        `    summary: ${JSON.stringify(site.summary)},`,
        `    publishAt: ${JSON.stringify(v.at)},`,
        ...(v.main ? [`    main: ${JSON.stringify(v.main)},`] : []),
        `    shorts: ${JSON.stringify(v.shorts)},`,
        `    tool: { href: ${JSON.stringify(site.tool.href)}, text: ${JSON.stringify(site.tool.text)} },`,
        "  },",
      ];
      entries.push(lines.join("\n") + "\n");
      added.push(v);
      for (const id of [v.main, v.shorts]) if (id) have.add(id);
      if (v.main) cover(files.main, join(wt, "public/videos", `${v.main}.webp`), "640:360");
      cover(files.shorts, join(wt, "public/videos", `${v.shorts}.webp`), "360:640");
    }
    // 別天卡著沒合的每日影片 PR：集數跟封面一起帶進來（帶不進來的留著，不擋今天這批）
    const carried = [];
    let open = [];
    try { open = JSON.parse(gh(["pr", "list", "--base", "dev", "--state", "open", "--limit", "100", "--json", "number,headRefName,url,isCrossRepository"]) || "[]"); } catch (e) { log(`讀不到開著的 PR：${why(e)}`); }
    const stuck = open
      .filter((p) => p.headRefName?.startsWith(DAILY_BRANCH) && p.headRefName !== br && !p.isCrossRepository)
      .sort((a, b) => a.headRefName.localeCompare(b.headRefName));
    for (const p of stuck) {
      try {
        fetchBranch(p.headRefName);
        const mine = [];
        for (const b of episodeBlocks(root("show", `origin/${p.headRefName}:src/lib/videos.ts`))) {
          const ids = blockIds(b);
          if (!ids.length || ids.some((id) => have.has(id))) continue;
          const topic = [...doneFromSite(b)][0];
          if (topic && (topics.has(topic) || mine.some((m) => m.topic === topic))) continue;
          // 先確認封面都在那條分支上，缺一張就整個 PR 不帶（不留下帶一半的）
          for (const id of ids) root("cat-file", "-e", `origin/${p.headRefName}:public/videos/${id}.webp`);
          mine.push({ b, ids, topic });
        }
        for (const { b, ids, topic } of mine) {
          if (topic) topics.add(topic);
          for (const id of ids) git("checkout", `origin/${p.headRefName}`, "--", `public/videos/${id}.webp`);
          entries.push(b);
          ids.forEach((id) => have.add(id));
        }
        carried.push(p);
        log(`帶上卡著的 PR #${p.number}（${p.headRefName}）${mine.length} 筆`);
      } catch (e) {
        log(`卡著的 PR #${p.number} 帶不進來，留著：${why(e)}`);
      }
    }
    if (!entries.length) return null;
    // 舊的排前面（帶進來的是前幾天的）
    const at = (b) => Date.parse(b.match(/\n    publishAt: "([^"]*)"/)?.[1] ?? "") || 0;
    const sorted = entries.map((b, i) => ({ b, i })).sort((x, y) => at(x.b) - at(y.b) || x.i - y.i).map((x) => x.b);
    const end = s.indexOf("\n];", s.indexOf("export const EPISODES"));
    s = s.slice(0, end + 1) + sorted.join("") + s.slice(end + 1);
    writeFileSync(f, s);
    const bad = await siteProblems(wt, before);
    if (bad.length) throw new Error(`影片區檢查沒過，不開 PR：${bad.slice(0, 5).join("、")}`);
    const pr = JSON.parse(gh(["pr", "list", "--head", br, "--base", "dev", "--state", "open", "--json", "number,title,body,url"]) || "[]")[0];
    const title = `video: 影片區加 ${date} 每日影片`;
    git("add", "src/lib/videos.ts", "public/videos");
    git("commit", "-q", "-m", `video: 影片區加 ${date} 的每日影片 ${entries.length} 筆（自動）\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`);
    git("push", "-q", "-u", "origin", br); // 不准 -f：第二班會把第一班的蓋掉（11/23、11/24 各漏過片）
    const list = added.map((v) => `「${v.title}」`).join("、") || "（這班沒有新的）";
    const also = carried.length ? `\n\n一起帶上之前卡著沒合的：${carried.map((p) => `#${p.number}`).join("、")}（合併後會關掉）。` : "";
    let url;
    if (pr) {
      gh(["api", "-X", "PATCH", `repos/{owner}/{repo}/pulls/${pr.number}`, "-f", `body=後來這班又加：${list}。${also}\n\n${pr.body}`]);
      url = pr.url;
      log(`官網影片區 PR 補上 ${entries.length} 筆：${url}`);
    } else {
      const body = `每日影片（pipeline/video/daily.mjs）傳好後自動加進 /videos：${list}。公開時間到了頁面才會顯示。${also}\n\n檢查過（id、封面、原有集數都在）就自動合進 dev；正式機要等 dev release 到 main。\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)`;
      url = gh(["pr", "create", "--base", "dev", "--head", br, "--title", title, "--body", body]).trim();
      log(`官網影片區 PR：${url}`);
    }
    let merged = false;
    let mergeError = "";
    for (let i = 0; i < MERGE_TRIES && !merged; i++) {
      if (i) await wait(10_000);
      try {
        gh(["pr", "merge", url, "--squash", "--admin", "--subject", `${title}（自動）`]);
        merged = true;
      } catch (e) {
        mergeError = why(e);
      }
    }
    if (!merged) {
      log(`官網影片區 PR 沒合進 dev，留著給下一班帶：${mergeError}`);
      return { url, merged, added: added.length, carried: [] };
    }
    log(`官網影片區 PR 已合進 dev：${url}`);
    // 合完才收：分支刪掉、卡著的舊 PR 關掉（它們的內容已經在 dev）
    try { root("push", "-q", "origin", "--delete", br); } catch (e) { log(`分支 ${br} 沒刪掉：${why(e)}`); }
    for (const p of carried) {
      try {
        gh(["pr", "close", String(p.number), "--comment", `內容已經跟著 ${url}（${date} 這班）一起合進 dev，這張關掉。`]);
        root("push", "-q", "origin", "--delete", p.headRefName);
      } catch (e) {
        log(`舊 PR #${p.number} 沒收乾淨：${why(e)}`);
      }
    }
    return { url, merged, added: added.length, carried: carried.map((p) => p.number) };
  } finally {
    root("worktree", "remove", "--force", wt);
  }
}

const MAX_BROKEN = 6;

/**
 * 一個時段一個題目做過去。make 丟錯＝這個題目不適合，換下一個候選（配音點數、額度用完才整班停）；
 * upload 丟錯＝記進 failed（整批紅燈）：這支的標題／說明被退就換下一個候選，其他的（傳片上限、登入失效、連不上）整班停。
 * 不適合做的（e.skip）一路往後找；做片失敗（截不到、配音不過）6 個就放棄這個時段，網站掛了不要把 200 個題目都試一遍。
 * 時段空著也記進 failed（紅燈，11/24、11/25「怎麼去」整天沒片沒人發現）。
 * e.main＝正片已經傳上去：用 partial 記下來（頻道上已經有，下一班不會再挑），這個時段不再補。
 */
export async function runJobs({ jobs, done, make, upload, partial, log }) {
  const used = new Set();
  const made = [];
  const failed = [];
  const line = (e) => e.message.replace(/\s+/g, " ").slice(0, 160);
  for (const j of jobs) {
    let filled = false;
    let broken = 0;
    for (let t; !filled && broken < MAX_BROKEN && (t = j.cands.find((c) => !used.has(c.key) && !done.has(c.key))); ) {
      used.add(t.key);
      let res;
      try {
        res = await make(t, j);
      } catch (e) {
        log(`${t.key} 跳過：${e.message.split("\n")[0]}`);
        if (!isOutOfCredit(e.message)) {
          if (!e.skip) broken++;
          continue;
        }
        log(`配音或額度用完，這班停下來：${e.message.split("\n")[0]}`);
        failed.push({ key: t.key, why: line(e) });
        return { made, failed };
      }
      try {
        made.push(await upload(res, j));
        filled = true;
      } catch (e) {
        failed.push({ key: t.key, why: e.reason || line(e) });
        if (e.main) {
          made.push(partial(res, j, e.main));
          filled = true;
        }
        if (!isVideoRejected(e)) {
          log(`上傳停在 ${t.key}：${e.message}`);
          return { made, failed };
        }
        log(`${t.key} 被 YouTube 退（${e.reason}），${filled ? "做下一個時段" : "換下一個題目"}：${line(e)}`);
      }
    }
    if (!filled) {
      const slot = `${j.at} ${j.shortsOnly ? "短影音" : "正片＋短影音"}`;
      const why = broken >= MAX_BROKEN ? `連著 ${broken} 個題目做不出來` : "沒有題目可做";
      log(`${slot}：${why}`);
      failed.push({ key: slot, why });
    }
  }
  return { made, failed };
}

export async function daily({ date = targetDateTw(), dryRun = false, site = true, env = process.env, log = console.log } = {}) {
  const creds = youtubeFromEnv(env);
  if (!creds) throw new Error("缺 YT_CLIENT_ID／YT_CLIENT_SECRET／YT_REFRESH_TOKEN");
  const token = await getAccessToken(creds);
  const videos = await channelVideos(token);
  const done = doneFromDescriptions(videos.map((v) => v.snippet?.description));
  for (const src of siteLists()) for (const k of doneFromSite(src)) done.add(k);
  const plan = planDay(date, done);
  const outRoot = resolve(env.VIDEO_OUT || join(tmpdir(), "maplehelper-daily", date));
  log(`${date}：頻道 ${videos.length} 支，做過 ${done.size} 個題目`);
  // 同一天第二班（或額度用完補傳）：頻道上已經有片的時段不再做；本機重跑另外看 made.json
  const madeFile = join(outRoot, "made.json");
  const before = existsSync(madeFile) ? JSON.parse(readFileSync(madeFile, "utf8")) : [];
  for (const v of before) done.add(v.key);
  const filled = filledSlots(date, videos);
  for (const at of filled) log(`${at} 已經有片，不再做`);
  for (const v of before) filled.add(v.at);
  const jobs = missingJobs(plan, filled);
  if (dryRun) {
    // 乾跑：讀頁面、寫稿、檢查標題跟說明合不合 YouTube 規定；不配音、不 render、不上傳
    const { failed } = await runJobs({
      jobs, done, log,
      make: (t) => draftTopic(t.key, join(outRoot, t.key, "work")),
      upload: async ({ topic, script }, j) => {
        const yt = parseYoutubeTxt(youtubeText(script));
        log(`${j.at} ${j.shortsOnly ? "短影音" : "正片＋短影音"} ${topic.key} ${yt.title}（標題 ${[...yt.title].length} 字、說明 ${Buffer.byteLength(yt.description)} bytes）`);
        const bad = youtubeProblems(yt);
        if (bad.length) throw Object.assign(new Error(bad.join("、")), { status: 400, reason: "invalidDescription" });
        return { key: topic.key };
      },
    });
    return { jobs: jobs.length, made: [], failed };
  }
  mkdirSync(outRoot, { recursive: true });
  const { made, failed } = await runJobs({
    jobs, done, log,
    make: (t, j) => makeTopic(t.key, { out: join(outRoot, t.key), shortsOnly: j.shortsOnly, log }),
    upload: async (res, j) => {
      const { title, description } = parseYoutubeTxt(readFileSync(res.files.youtube, "utf8"));
      const publishAt = publishTime(j.at);
      let main = null;
      try {
        if (!j.shortsOnly) {
          main = await uploadVideo({ file: res.files.main, title, description, tags: SERIES_TAGS, publishAt, token });
          try { await setThumbnail({ videoId: main, file: res.files.cover, token }); } catch (e) { log(`封面沒設成：${e.message}`); }
        }
        const shorts = await uploadVideo({ file: res.files.shorts, title: shortsTitle(title), description, tags: SERIES_TAGS, publishAt, token });
        log(`傳好 ${res.key}：${main ? `正片 ${main}、` : ""}短影音 ${shorts}（${j.at} 公開）`);
        return { key: res.key, title: res.script.site.title, at: j.at, main, shorts, out: res.outDir };
      } catch (e) {
        throw Object.assign(e, { main });
      }
    },
    partial: (res, j, main) => ({ key: res.key, title: res.script.site.title, at: j.at, main, shorts: null, out: res.outDir }),
  });
  const all = [...before, ...made];
  writeFileSync(madeFile, JSON.stringify(all, null, 2));
  if (site && env.GH_TOKEN && made.length) {
    try {
      const r = await addToSite(all, { date, log });
      if (r && !r.merged) failed.push({ key: "官網影片區 PR", why: `開了沒合進 dev：${r.url}` });
    } catch (e) {
      const why = e.message.split("\n")[0];
      log(`官網影片區 PR 沒開成：${why}`);
      failed.push({ key: "官網影片區 PR", why: why.slice(0, 160) });
    }
  }
  return { jobs: jobs.length, made, failed };
}

/**
 * 排程要紅燈的理由（空的＝綠燈）：有題目被退、時段空著、中途停下來、官網 PR 沒開成
 * （11/23～11/25 每晚說明被退、後面全沒做，卻因為第一支有傳成而顯示成功）；
 * 有時段要做卻一支都沒做出來（11/18、11/19 配音點數用完卻顯示成功）。第二班沒事做是綠燈。
 */
export function exitProblems({ jobs, made, failed, dryRun = false }) {
  const out = [];
  if (failed.length) out.push(`沒做成 ${failed.length} 個：${failed.map((f) => `${f.key}（${f.why}）`).join("、")}`);
  if (!dryRun && jobs && !made.length) out.push("一支都沒做出來");
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const a = process.argv.slice(2);
  const di = a.indexOf("--date");
  const dryRun = a.includes("--dry-run");
  const r = await daily({ date: di >= 0 ? a[di + 1] : undefined, dryRun, site: !a.includes("--no-site") });
  console.log(`完成：${r.made.length} 個題目`);
  for (const why of exitProblems({ ...r, dryRun })) {
    console.error(why);
    process.exitCode = 1;
  }
}
