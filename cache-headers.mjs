// 靜態檔的快取規則。Vercel 上由 next.config.mjs 的 headers() 套用；
// Cloudflare 上是整站靜態輸出，headers() 不會生效，改由 scripts/cf/build.mjs 照這份寫成 out/_headers。
// 同一路徑命中多條時，後面的規則覆蓋前面的——所以通用的長快取放最前面，
// 需要每次確認的入口檔放後面蓋過去。
export const CACHE_HEADERS = [
  {
    // 資料檔的網址帶著版本號，內容不會變，可以放心長快取。
    source: "/data/:path*",
    headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
  },
  {
    source: "/assets/:path*",
    headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
  },
  {
    // 攻略文的圖檔名固定（hero.jpg、<地圖id>.webp），重畫就蓋掉原檔，不能跟著 /assets 放一年，不然換圖會被舊圖卡一年。
    // v3.37：原本 max-age=0（每張圖每次都回伺服器問一次，手機慢網路一張多等一趟來回），改成 10 分鐘內直接用，
    // 之後一天內先畫手上那張、背景去問有沒有新的（stale-while-revalidate）。換圖後最慢：10 分鐘內看到舊圖，之後再看一次就是新圖。
    // 列表卡片的小圖不在這裡：檔名帶主圖的雜湊，放 /assets/guide-cards/ 吃上面那條一年長快取。
    source: "/assets/guides/:path*",
    headers: [{ key: "Cache-Control", value: "public, max-age=600, stale-while-revalidate=86400" }],
  },
  {
    // 練功場的圖檔名固定，重抓就蓋掉原檔：快取一天就好
    source: "/arena/:path*",
    headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
  },
  // v3.37：練功場的地圖、怪、角色、技能特效，程式裡的網址都帶 ?v=<內容雜湊>（src/lib/arena/*.gen.json），圖換了網址就換，
  // 放一年長快取。地圖一張 513KB，原本隔天就要重抓。沒帶 ?v 的（card.webp、thumb-*.webp）照上一條一天。
  // 寫法：檔名中間要接萬用的用 ":file"（一段檔名），不能寫 "mob-:path*"——Next 的規則不收（建置會掛：Can not repeat "path" without a prefix and suffix）。
  // Cloudflare 那邊 scripts/cf/build.mjs 會把結尾的 ":file" 跟 ":path*" 都換成 "*"。
  ...["/arena/map.webp", "/arena/mob-:file", "/arena/hero-:file", "/arena/fx-:file"].map(source => ({
    source,
    headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
  })),
  {
    // meta 是遊戲資料的版本入口，必須每次回伺服器確認，否則資料更新了使用者也拿不到。
    source: "/data/meta.json",
    headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
  },
  {
    // 攻略的版本入口（每職一檔的攻略用它的建置時間當版本號）
    source: "/data/guides/common.json",
    headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
  },
  {
    // 裝備卡（一半是玩家攻略，研究改了 meta 版本號不會動）：每次回伺服器確認
    source: "/data/gear.json",
    headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
  },
  {
    // 衝卷模擬的小檔（build-gear 寫，可單獨重跑、meta 版本號不會動）：每次回伺服器確認
    source: "/data/scroll-sim.json",
    headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
  },
  {
    // 紙娃娃的小檔（build-gear 寫，可單獨重跑、meta 版本號不會動）：每次回伺服器確認
    source: "/data/avatar.json",
    headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
  },
  {
    // 練功測速的名字樣板（手動重產、不跟 meta 的版本號走）：每次回伺服器確認，重產後才不會拿到舊樣板
    source: "/data/speed-names.json",
    headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
  },
  // v3.37：public 底下其他檔名固定、很少換的圖（影片封面、職業頭像、小地圖、導覽列以外還在用的楓葉原檔、分頁圖示）。
  // 原本沒寫規則，Cloudflare 預設 max-age=0，回訪每張都要回伺服器問。改成一天內直接用，之後七天內先畫手上那張、背景去問。
  // 換圖後最慢隔天看到新的；要馬上換就換檔名或加 ?v=。
  ...["/videos/:path*", "/jobs/:path*", "/minimaps/:path*", "/skill-icons/:path*", "/avatar-showcase/:path*", "/rename/:path*", "/brand-emblem.png", "/og.jpg", "/favicon.ico", "/icon.png", "/apple-icon.png"].map(source => ({
    source,
    headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
  })),
];

/**
 * 安全標頭（v3.37）：整站每個回應都帶。Vercel 由 next.config.mjs 套，Cloudflare 寫進三個 Worker 的 _headers（scripts/cf/build.mjs）。
 * 只放不會擋東西的四條；**沒有放 Content-Security-Policy**——站上有 GA、AdSense、YouTube 內嵌、綠界／LINE Pay 導頁，
 * 整套 CSP 寫錯一條就會擋掉其中一樣，要加得另外排時間一樣一樣測。
 *  - Strict-Transport-Security：一年內瀏覽器只用 https 連這個網域。沒加 includeSubDomains／preload（子網域以後要放什麼還不知道，加了很難收回）
 *  - X-Content-Type-Options: nosniff：瀏覽器照我們給的檔案類型處理，不自己猜
 *  - Referrer-Policy: strict-origin-when-cross-origin：連到別站只帶網域不帶完整網址（瀏覽器預設值，寫明而已）。
 *    不能改成 no-referrer：YouTube 內嵌播放器沒收到來源網域會拒播
 *  - X-Frame-Options: SAMEORIGIN：別的網站不能把我們的頁面包在框裡（防點擊劫持）；我們自己內嵌 YouTube 不受影響（那是 YouTube 的標頭管的）
 * _headers 只管靜態檔的回應；/api/* 是 Worker 自己回的，不吃 _headers——v3.47 起 cf/worker.ts 在出口讀這一份補上（值只留這裡一份）。
 */
export const SECURITY_HEADERS = [
  {
    source: "/:path*",
    headers: [
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
    ],
  },
];
