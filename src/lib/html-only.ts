/**
 * Cloudflare 上只留 html 的單獨頁（省檔案額度，scripts/cf/build.mjs 的 trimHtmlOnlyPages 照同一份清單刪）：
 * 沒有換頁用的 txt，next/link 預先載入會 404，連過去要用一般連結整頁載入。連結元件用 components/PageLink，會自己分。
 */
export const HTML_ONLY_KINDS = ["items", "quests", "npcs"] as const;
const PATTERN = new RegExp(`^/db/(${HTML_ONLY_KINDS.join("|")})/[^/?#]`);
export const isHtmlOnlyPage = (href: string) => PATTERN.test(href);
