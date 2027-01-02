import { respawnLlmsLines } from "@/lib/boss/respawn-table";
import { articlePath, articleRangeLabel } from "@/lib/job-article";
import { listPatchPages } from "@/lib/patches";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import { SITE_PAGES } from "@/lib/site-pages";
import { staticGuide, staticGuideDocs, staticGuideJobs, staticJobArticleKeys, staticMeta } from "@/lib/static-data";

/**
 * /llms.txt：給 AI（ChatGPT、Claude、Perplexity…）讀的網站說明（llmstxt.org 的格式）。
 * 寫這個站是什麼、每一頁能查什麼、資料從哪來，AI 回答經典版問題時比較會引用、也比較不會講錯。
 */
export const dynamic = "force-static";

/** 分等級攻略文：有文章才有這一區 */
function articleLines(): string[] {
  const keys = staticJobArticleKeys();
  if (!keys.length) return [];
  return [
    "## 分等級攻略文（去哪練、幾下打死、幾等不 MISS，數字由站上計算）",
    "",
    ...keys.map(({ job, from, to }) => `- [${staticGuide(job).name} ${articleRangeLabel(from, to)}](${SITE_URL}${articlePath(job, from, to)})`),
    "",
  ];
}

/** 一般攻略文（v1.88，src/content/guides）：轉職、活動這類不是「職業×等級」的文章 */
function docLines(): string[] {
  const docs = staticGuideDocs();
  if (!docs.length) return [];
  return ["## 攻略文章", "", ...docs.map(doc => `- [${doc.title}](${SITE_URL}/guides/${doc.slug})：${doc.description}`), ""];
}

/** 改版整理（v1.94）：只列有重點檔的版本 */
function patchLines(): string[] {
  const pages = listPatchPages();
  if (!pages.length) return [];
  return ["## 改版紀錄（每版新增的道具、任務、改了數字的東西）", "", ...pages.map(page => `- [${page.version} ${page.title}](${SITE_URL}/updates/${page.version})`), ""];
}

export function GET() {
  const meta = staticMeta();
  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> 台服《新楓之谷：經典版》（MapleStory Classic，台灣伺服器）的玩家自製規劃工具。只收錄目前開放的內容：等級上限 Lv.${meta.release?.levelCap ?? 120}、三轉，楓之島、維多利亞島、天空之城、冰原雪域與廢礦區。不是 Artale，也不是 GMS Classic。與遊戲官方無關。`,
    "",
    "怪物、道具、任務、技能的名稱與數值來自遊戲客戶端資產匯出；傳送門路線取自 v83 版本地圖檔（經典版改過的通道可能不同）；職業攻略彙整自巴哈姆特等台灣玩家社群，每段附出處。官方沒有公開掉落機率，本站也不提供。",
    meta.dataGeneratedAtText ? `遊戲資料版本 ${meta.gameVersion ?? ""}，產生時間 ${meta.dataGeneratedAtText}。` : "",
    "",
    "## 工具與頁面",
    "",
    ...SITE_PAGES.filter(page => page.what).map(page => `- [${page.name}](${SITE_URL}${page.path})：${page.what}`),
    "",
    "## 職業攻略（配點、技能點法、各等級練功地圖）",
    "",
    ...staticGuideJobs().map(job => `- [${staticGuide(job).name}](${SITE_URL}/jobs/${job})`),
    "",
    ...respawnLlmsLines(SITE_URL),
    ...articleLines(),
    ...docLines(),
    ...patchLines(),
    "## 單筆資料頁",
    "",
    "每個怪物、道具、任務、技能、地圖、NPC 各有一頁，網址照編號組；編號在各自的清單頁（上面「工具與頁面」的查資料那幾頁）查得到。這些頁不列在 sitemap.xml，sitemap 只有攻略、職業、工具跟清單頁。",
    "",
    `- 怪物：${SITE_URL}/db/monsters/<怪物編號>，例 ${SITE_URL}/db/monsters/100100（嫩寶）——數值、出沒地圖、掉落物`,
    `- 道具：${SITE_URL}/db/items/<道具編號>——裝備數值、誰會掉、哪個任務給（只有部分道具有單獨頁，沒有的在 ${SITE_URL}/db/items 查）`,
    `- 任務：${SITE_URL}/db/quests/<任務編號>——等級與職業條件、找誰、交什麼、拿多少`,
    `- 技能：${SITE_URL}/db/skills/<技能編號>——每一級的數值`,
    `- 地圖：${SITE_URL}/db/maps/<地圖編號>——有哪些怪、NPC、門通去哪（收進圖鑑的地圖才有頁）`,
    `- NPC：${SITE_URL}/db/npcs/<NPC 編號>——在哪、賣什麼、有哪些任務（收進圖鑑的 NPC 才有頁）`,
    "",
  ];
  return new Response(lines.filter((line, index, all) => line !== "" || all[index - 1] !== "").join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
