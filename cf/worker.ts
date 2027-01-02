// cf/worker.ts
// Cloudflare 上的楓谷幫手：網頁全是 out/ 的靜態檔（Cloudflare 直接回，不算 Worker 請求次數），
// 只有 wrangler.jsonc 的 run_worker_first 列的路徑會跑進來：
//  - /api/*：直接 import src/app/api 的 route handler（跟 Vercel 上同一份程式）
//  - /assets/items/*、/arena/*（練功場的圖）：道具圖在另一個 Worker（一版 2 萬檔上限拆出去的），經 service binding 轉過去。
//    正式網域改走路由直接打到那個 Worker，不經過這裡（這裡每張圖都算一次請求）
//  - /og/*：每頁的分享預覽圖（v2.31，約 3,600 張）也放不下，在 maplehelper-og Worker，經 service binding 轉過去。
//    只有分享、爬蟲會抓，量很小，不另外開路由
import * as avatarShare from "../src/app/api/avatar/share/route";
import * as bossEvents from "../src/app/api/boss/events/route";
import * as bossIntervals from "../src/app/api/boss/intervals/route";
import * as bossRooms from "../src/app/api/boss/rooms/route";
import * as donateEcpay from "../src/app/api/donate/ecpay/route";
import * as donateEcpayNotify from "../src/app/api/donate/ecpay/notify/route";
import * as donateEcpayResult from "../src/app/api/donate/ecpay/result/route";
import * as donateLinePay from "../src/app/api/donate/linepay/route";
import * as donateLinePayConfirm from "../src/app/api/donate/linepay/confirm/route";
import * as speedBoard from "../src/app/api/speed/board/route";
import * as speedOverview from "../src/app/api/speed/overview/route";
import * as speedRuns from "../src/app/api/speed/runs/route";
import { SECURITY_HEADERS } from "../cache-headers.mjs";

type Handler = (request: Request) => Promise<Response>;
type Fetcher = { fetch: (request: Request) => Promise<Response> };
type RateLimit = { limit: (options: { key: string }) => Promise<{ success: boolean }> };
export type Env = { ASSETS: Fetcher; ITEMS?: Fetcher; OG?: Fetcher; DONATE_LIMITER?: RateLimit };

/**
 * 贊助付款端點防灌（v2.25）：wrangler.jsonc 的 ratelimits 綁定 DONATE_LIMITER（同位址一分鐘 5 次）。
 * v2.24 原本放 Worker 記憶體，測試機實測連按 7 次都過（請求分到不同 isolate），改用 Cloudflare 的限流。
 * 只擋開付款單的兩支；綠界背景通知、付完導回不擋。沒綁（本機、測試）就不限。
 */
const DONATE_START: Record<string, "ecpay" | "linepay"> = { "/api/donate/ecpay": "ecpay", "/api/donate/linepay": "linepay" };

async function donateBlocked(request: Request, path: string, env: Env): Promise<Response | null> {
  const method = DONATE_START[path];
  if (!method || !env.DONATE_LIMITER) return null;
  const key = request.headers.get("cf-connecting-ip") ?? "unknown";
  const { success } = await env.DONATE_LIMITER.limit({ key });
  return success ? null : Response.redirect(`${new URL(request.url).origin}/support?status=failed&method=${method}`, 303);
}

export const ROUTES: Record<string, Partial<Record<string, Handler>>> = {
  "/api/avatar/share": avatarShare,
  "/api/boss/events": bossEvents,
  "/api/boss/intervals": bossIntervals,
  "/api/boss/rooms": bossRooms,
  "/api/donate/ecpay": donateEcpay,
  "/api/donate/ecpay/notify": donateEcpayNotify,
  "/api/donate/ecpay/result": donateEcpayResult,
  "/api/donate/linepay": donateLinePay,
  "/api/donate/linepay/confirm": donateLinePayConfirm,
  "/api/speed/board": speedBoard,
  "/api/speed/overview": speedOverview,
  "/api/speed/runs": speedRuns,
};

/** route handler 拿 x-forwarded-for 的第一個當網路位址（Vercel 的寫法）；Cloudflare 的真實位址在 cf-connecting-ip */
function withClientIp(request: Request): Request {
  const ip = request.headers.get("cf-connecting-ip");
  if (!ip) return request;
  const headers = new Headers(request.headers);
  headers.set("x-forwarded-for", ip);
  return new Request(request, { headers });
}

/**
 * 安全標頭（v3.47）：四條的值跟靜態檔同一份（cache-headers.mjs 的 SECURITY_HEADERS，要改只改那裡）。
 * 靜態檔靠 _headers 帶，但 _headers 不管 Worker 自己回的回應——v3.37 上線後實測 /api/* 一條都沒有，所以在這裡的出口補。
 * route 自己已經設的同名標頭不動（不蓋掉、也不會變兩條）。
 * 贊助那幾支確認過不受影響：回的是頂層導頁（自動送出表單的那一頁、303 轉址）跟給綠界伺服器看的純文字，
 * 沒有哪一支是設計給別的網站用框載入的（X-Frame-Options 只擋「被別站包在框裡」）。
 */
export const API_SECURITY_HEADERS: { key: string; value: string }[] = SECURITY_HEADERS.flatMap(rule => rule.headers);

function withSecurityHeaders(response: Response): Response {
  const missing = API_SECURITY_HEADERS.filter(({ key }) => !response.headers.has(key));
  if (missing.length === 0) return response;
  // Response.redirect() 回來的標頭是唯讀的，直接 set 會丟例外：包一份新的（狀態、內容、原本的標頭都照搬）再加
  const copy = new Response(response.body, response);
  for (const { key, value } of missing) copy.headers.set(key, value);
  return copy;
}

export async function handle(request: Request, env: Env, routes = ROUTES): Promise<Response> {
  const { pathname } = new URL(request.url);
  // 這三種是原樣轉給靜態檔／另外兩個 Worker，安全標頭由各自的 _headers 帶，這裡不重包
  if (pathname.startsWith("/assets/items/") || pathname.startsWith("/arena/")) return env.ITEMS ? env.ITEMS.fetch(request) : env.ASSETS.fetch(request);
  if (pathname.startsWith("/og/")) return env.OG ? env.OG.fetch(request) : env.ASSETS.fetch(request);
  const path = pathname.replace(/\/$/, "");
  const route = routes[path];
  if (!route) return env.ASSETS.fetch(request);
  return withSecurityHeaders(await respond(request, path, route, env));
}

/** Worker 自己回的 /api/*：方法不對的 405、贊助限流的 303、route handler 的回應。出口統一在 handle 補安全標頭 */
async function respond(request: Request, path: string, route: Partial<Record<string, Handler>>, env: Env): Promise<Response> {
  const handler = route[request.method];
  if (!handler) return new Response(null, { status: 405, headers: { Allow: Object.keys(route).filter(k => /^[A-Z]+$/.test(k)).join(", ") } });
  if (request.method === "POST") {
    const blocked = await donateBlocked(request, path, env);
    if (blocked) return blocked;
  }
  return handler(withClientIp(request));
}

export default { fetch: (request: Request, env: Env) => handle(request, env) };
