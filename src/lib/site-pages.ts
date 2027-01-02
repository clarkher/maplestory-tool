/**
 * 站上的固定頁面：sitemap.xml 跟 llms.txt（給 AI 讀的網站說明）共用這一份。
 * 新增頁面要加在這裡，兩邊才會一起有。
 */
export type SitePage = { path: string; name: string; what: string; priority: number };

export const SITE_PAGES: SitePage[] = [
  { path: "/", name: "我的路線", what: "選職業、填等級，告訴你現在去哪練、先解哪些任務、技能點哪個", priority: 1 },
  { path: "/plan/train", name: "打怪練功", what: "照等級排出練功地圖：刷怪點、回生秒數、一輪經驗、命中需求", priority: 0.9 },
  { path: "/plan/quest", name: "解任務", what: "這個等級、職業現在接得到的任務", priority: 0.9 },
  { path: "/plan/farm", name: "刷寶物", what: "勾想要的道具，排出一趟收最多樣的地圖", priority: 0.9 },
  { path: "/plan/bundle", name: "任務打包", what: "要跑同一張圖的任務併成一趟，數量加總", priority: 0.9 },
  { path: "/plan/buy", name: "拍賣買齊就能交的任務", what: "不用打怪、買齊東西直接交的任務", priority: 0.8 },
  { path: "/plan/damage", name: "傷害計算機", what: "算技能每一下多少、打怪幾下打死，兩套點法並排比", priority: 0.8 },
  { path: "/plan/arena", name: "練功場", what: "填自己的裝備數值，在網頁操控角色打怪 60 秒，看每下多痛、幾次打死、10 分鐘多少經驗", priority: 0.8 },
  { path: "/plan/boss", name: "野王計時", what: "打死野王按一下，算每個頻道還要多久重生", priority: 0.7 },
  { path: "/future", name: "未來視", what: "下一版大概何時開、會開什麼，現在該先囤哪些材料（全部標明官方或推估）", priority: 0.8 },
  { path: "/plan/leaf", name: "楓葉武器衝卷規劃器", what: "楓葉商會（2026/12/16 已結束）當時每天換武器還是卷軸的日曆，算最後攻擊衝到幾以上的機會", priority: 0.3 },
  { path: "/plan/scroll", name: "衝卷模擬", what: "選裝備跟卷軸，算衝到想要的張數要準備多少", priority: 0.7 },
  { path: "/plan/avatar", name: "紙娃娃", what: "換髮型、臉型、點裝，看角色穿起來長怎樣，可以下載或分享", priority: 0.7 },
  { path: "/plan/guild", name: "公會徽章", what: "挑底圖、圖案和顏色，先看看公會徽章做出來長怎樣", priority: 0.6 },
  { path: "/plan/rename", name: "名字變怪物", what: "在登記書簽上你的 ID，留下的筆畫拼成一隻楓之谷經典版的怪物", priority: 0.5 },
  { path: "/plan/pq", name: "組隊指揮", what: "月妙、超綠、女神組隊任務一關一關要做什麼、喊什麼，按一下複製；幫隊長算下一組誰換到哪", priority: 0.7 },
  { path: "/plan/speed", name: "練功測速", what: "分享遊戲畫面，自動算 10 分鐘拿多少經驗", priority: 0.7 },
  { path: "/price/fx", name: "楓幣匯率", what: "雪吉拉 1 億楓幣值多少台幣、每天走勢", priority: 0.7 },
  { path: "/event/halloween", name: "萬聖節任務攻略", what: "2026 萬聖節雪原的面具祭典（11/11 已結束）1～3 章照順序、要打的怪去哪打", priority: 0.3 },
  { path: "/guides", name: "攻略", what: "各職業每段等級的攻略文（去哪練、幾下打死、必解任務）、1–30 懶人包、組隊任務圖解、活動攻略", priority: 0.9 },
  { path: "/videos", name: "影片", what: "楓谷幫手 YouTube 頻道的短影音跟正片：地圖怎麼走、打怪幾下、楓葉武器怎麼衝、活動重點", priority: 0.6 },
  { path: "/updates", name: "改版紀錄", what: "每次改版新增的道具、任務、怪物，以及改了數字的東西，照版本整理、附道具圖", priority: 0.8 },
  { path: "/guide", name: "1–30 懶人包", what: "新手任務 → 轉職 → 月妙 → 超綠，五大職業轉職與配點", priority: 0.9 },
  { path: "/go", name: "地圖導航", what: "輸入目的地，一段一段告訴你走哪個傳送門", priority: 0.8 },
  { path: "/db", name: "查資料", what: "怪物、道具、任務、技能、地圖、NPC 資料查詢", priority: 0.8 },
  { path: "/db/monsters", name: "怪物資料", what: "數值、屬性抗性、出沒地圖、掉落物", priority: 0.7 },
  { path: "/db/items", name: "道具資料", what: "裝備數值、誰會掉、哪個任務給", priority: 0.7 },
  { path: "/db/quests", name: "任務資料", what: "等級與職業條件、找誰、交什麼、拿多少", priority: 0.7 },
  { path: "/db/skills", name: "技能資料", what: "每個技能每一級的數值", priority: 0.7 },
  { path: "/db/maps", name: "地圖資料", what: "每張圖有哪些怪、各幾隻、NPC、門通去哪", priority: 0.7 },
  { path: "/db/npcs", name: "NPC 資料", what: "在哪、賣什麼、有哪些任務", priority: 0.7 },
  { path: "/about", name: "資料從哪來", what: "資料來源、更新方式與限制", priority: 0.5 },
  { path: "/contact", name: "聯絡我們", what: "回報錯誤、建議", priority: 0.3 },
  { path: "/support", name: "贊助楓谷幫手", what: "自願贊助，用信用卡、ATM、超商代碼或 LINE Pay，不會解鎖任何功能", priority: 0.2 },
  { path: "/privacy", name: "隱私權政策", what: "", priority: 0.2 },
  { path: "/terms", name: "服務條款", what: "", priority: 0.2 },
];
