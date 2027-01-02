import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

vi.mock("@neondatabase/serverless", () => ({ neon: vi.fn() }));
const { handle } = await import("./worker");

const fetcher = (name: string) => ({ fetch: vi.fn(async (request: Request) => new Response(`${name} ${new URL(request.url).pathname}`)) });

describe("Cloudflare Worker 分流", () => {
  it("API 交給 route handler，網路位址從 cf-connecting-ip 換成 x-forwarded-for", async () => {
    const seen: Request[] = [];
    const routes = { "/api/speed/board": { GET: async (request: Request) => (seen.push(request), new Response("board")) } };
    const env = { ASSETS: fetcher("assets") };
    const response = await handle(new Request("https://maplehelper.tw/api/speed/board?map=1", { headers: { "cf-connecting-ip": "1.2.3.4" } }), env, routes);
    expect(await response.text()).toBe("board");
    expect(seen[0].headers.get("x-forwarded-for")).toBe("1.2.3.4");
    expect(new URL(seen[0].url).search).toBe("?map=1");
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it("v2.25 贊助付款端點走 Cloudflare 限流：超過回 /support?status=failed，不碰 route；沒綁限流就照常", async () => {
    const hit = vi.fn(async () => new Response("pay"));
    const routes = { "/api/donate/linepay": { POST: hit }, "/api/donate/ecpay/notify": { POST: hit } };
    const blocked = { limit: vi.fn(async () => ({ success: false })) };
    const post = (path: string) => new Request(`https://maplehelper.tw${path}`, { method: "POST", headers: { "cf-connecting-ip": "1.2.3.4" } });

    const response = await handle(post("/api/donate/linepay"), { ASSETS: fetcher("assets"), DONATE_LIMITER: blocked }, routes);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://maplehelper.tw/support?status=failed&method=linepay");
    expect(blocked.limit).toHaveBeenCalledWith({ key: "1.2.3.4" });
    expect(hit).not.toHaveBeenCalled();

    // 綠界背景通知不能被限流擋（綠界會一直重送）
    expect(await (await handle(post("/api/donate/ecpay/notify"), { ASSETS: fetcher("assets"), DONATE_LIMITER: blocked }, routes)).text()).toBe("pay");
    // 沒綁（本機、測試）照常
    expect(await (await handle(post("/api/donate/linepay"), { ASSETS: fetcher("assets") }, routes)).text()).toBe("pay");
    const open = { limit: vi.fn(async () => ({ success: true })) };
    expect(await (await handle(post("/api/donate/linepay"), { ASSETS: fetcher("assets"), DONATE_LIMITER: open }, routes)).text()).toBe("pay");
  });

  it("API 不支援的方法回 405 並列出可用方法", async () => {
    const routes = { "/api/boss/rooms": { POST: async () => new Response("ok") } };
    const response = await handle(new Request("https://maplehelper.tw/api/boss/rooms"), { ASSETS: fetcher("assets") }, routes);
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });

  it("道具圖轉給道具圖 Worker；沒綁就退回靜態檔", async () => {
    const items = fetcher("items");
    const request = new Request("https://maplehelper.tw/assets/items/1302020.png");
    expect(await (await handle(request, { ASSETS: fetcher("assets"), ITEMS: items })).text()).toBe("items /assets/items/1302020.png");
    expect(await (await handle(request, { ASSETS: fetcher("assets") })).text()).toBe("assets /assets/items/1302020.png");
  });

  it("練功場的圖（/arena/*）也走道具圖 Worker；練功場頁面照舊在主站（v3.21）", async () => {
    const env = { ASSETS: fetcher("assets"), ITEMS: fetcher("items") };
    expect(await (await handle(new Request("https://maplehelper.tw/arena/map.webp"), env)).text()).toBe("items /arena/map.webp");
    expect(await (await handle(new Request("https://maplehelper.tw/plan/arena"), env)).text()).toBe("assets /plan/arena");
    const text = fs.readFileSync(path.resolve("wrangler.jsonc"), "utf8");
    expect(text.match(/"run_worker_first": \[[^\]]*"\/arena\/\*"/g)).toHaveLength(2);
  });

  it("分享預覽圖（/og/*）轉給預覽圖 Worker；沒綁就退回靜態檔（v2.31）", async () => {
    const request = new Request("https://maplehelper.tw/og/db/monsters/1210102.jpg");
    expect(await (await handle(request, { ASSETS: fetcher("assets"), OG: fetcher("og") })).text()).toBe("og /og/db/monsters/1210102.jpg");
    expect(await (await handle(request, { ASSETS: fetcher("assets") })).text()).toBe("assets /og/db/monsters/1210102.jpg");
    // 全站預設圖 /og.jpg 還在主站
    expect(await (await handle(new Request("https://maplehelper.tw/og.jpg"), { ASSETS: fetcher("assets"), OG: fetcher("og") })).text()).toBe("assets /og.jpg");
  });

  it("wrangler 設定：正式機、測試機都綁 OG、/og/* 先跑 Worker", () => {
    const text = fs.readFileSync(path.resolve("wrangler.jsonc"), "utf8");
    expect(text).toContain('{ "binding": "OG", "service": "maplehelper-og" }');
    expect(text).toContain('{ "binding": "OG", "service": "maplehelper-og-dev" }');
    expect(text.match(/"run_worker_first": \[[^\]]*"\/og\/\*"/g)).toHaveLength(2);
  });

  it("其他路徑交給靜態檔", async () => {
    const response = await handle(new Request("https://maplehelper.tw/api/nope"), { ASSETS: fetcher("assets") }, {});
    expect(await response.text()).toBe("assets /api/nope");
  });

  it("分享連結 HEAD（真的 route）：200 帶一樣的標頭、沒有內容，靜態檔不會被碰到", async () => {
    const env = { ASSETS: fetcher("assets") };
    const request = new Request("https://maplehelper.tw/api/avatar/share?s=2000&h=30030&f=20000&w=1040002", { method: "HEAD" });
    const response = await handle(request, env);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(await response.text()).toBe("");
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it("分享連結 HEAD 缺 h（真的 route）：302 帶 location、沒有內容", async () => {
    const request = new Request("https://maplehelper.tw/api/avatar/share?s=2000&f=20000&w=1040002", { method: "HEAD" });
    const response = await handle(request, { ASSETS: fetcher("assets") });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://maplehelper.tw/plan/avatar?s=2000&f=20000&w=1040002");
    expect(await response.text()).toBe("");
  });

  // v3.47：安全標頭（v3.37）原本只寫進 _headers，那只管靜態檔；Worker 自己回的 /api/* 一條都沒有（測試機實測 /api/boss/events）
  describe("v3.47 API 回應帶安全標頭", () => {
    const FOUR = {
      "strict-transport-security": "max-age=31536000",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "x-frame-options": "SAMEORIGIN",
    };
    const expectFour = (response: Response) => {
      for (const [key, value] of Object.entries(FOUR)) expect(response.headers.get(key), key).toBe(value);
    };
    const env = () => ({ ASSETS: fetcher("assets") });
    const get = (path: string) => new Request(`https://maplehelper.tw${path}`);
    const post = (path: string, body?: URLSearchParams) => new Request(`https://maplehelper.tw${path}`, { method: "POST", body, headers: { "cf-connecting-ip": "1.2.3.4" } });

    it("值只有一份定義：跟靜態檔用的 SECURITY_HEADERS 同一份", async () => {
      const { API_SECURITY_HEADERS } = await import("./worker");
      const { SECURITY_HEADERS } = await import("../cache-headers.mjs");
      expect(API_SECURITY_HEADERS).toEqual(SECURITY_HEADERS.flatMap(rule => rule.headers));
      expect(Object.fromEntries(API_SECURITY_HEADERS.map(({ key, value }) => [key.toLowerCase(), value]))).toEqual(FOUR);
    });

    it("成功回應：四條都在，原本的狀態、內容、標頭照舊", async () => {
      const routes = { "/api/speed/board": { GET: async () => Response.json({ open: true }, { headers: { "Cache-Control": "public, s-maxage=60" } }) } };
      const response = await handle(get("/api/speed/board?map=1"), env(), routes);
      expect(response.status).toBe(200);
      expectFour(response);
      expect(response.headers.get("cache-control")).toBe("public, s-maxage=60");
      expect(response.headers.get("content-type")).toContain("application/json");
      expect(await response.json()).toEqual({ open: true });
    });

    it("錯誤回應（400、429、500、503）：四條都在，狀態跟內容照舊", async () => {
      for (const status of [400, 429, 500, 503]) {
        const routes = { "/api/boss/events": { GET: async () => Response.json({ ok: false }, { status }) } };
        const response = await handle(get("/api/boss/events"), env(), routes);
        expect(response.status).toBe(status);
        expectFour(response);
        expect(await response.json()).toEqual({ ok: false });
      }
    });

    it("方法不對的 405：四條都在，Allow 照舊", async () => {
      const response = await handle(get("/api/boss/rooms"), env(), { "/api/boss/rooms": { POST: async () => new Response("ok") } });
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("POST");
      expectFour(response);
    });

    it("轉址（Response.redirect 的標頭是唯讀的）：四條都在，Location 照舊", async () => {
      const routes = { "/api/donate/linepay": { POST: async () => Response.redirect("https://sandbox-web-pay.line.me/web/payment/wait?transactionReserveId=abc", 303) } };
      const response = await handle(post("/api/donate/linepay"), env(), routes);
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe("https://sandbox-web-pay.line.me/web/payment/wait?transactionReserveId=abc");
      expectFour(response);
    });

    it("贊助限流擋下來的 303：四條都在", async () => {
      const blocked = { limit: vi.fn(async () => ({ success: false })) };
      const response = await handle(post("/api/donate/ecpay"), { ...env(), DONATE_LIMITER: blocked }, { "/api/donate/ecpay": { POST: async () => new Response("pay") } });
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe("https://maplehelper.tw/support?status=failed&method=ecpay");
      expectFour(response);
    });

    it("route 自己已經設的同名標頭不蓋掉、也不重複", async () => {
      const routes = { "/api/x": { GET: async () => new Response("x", { headers: { "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" } }) } };
      const response = await handle(get("/api/x"), env(), routes);
      expect(response.headers.get("x-frame-options")).toBe("DENY");
      expect(response.headers.get("referrer-policy")).toBe("no-referrer");
      expect(response.headers.get("strict-transport-security")).toBe(FOUR["strict-transport-security"]);
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    });

    it("不加 Content-Security-Policy", async () => {
      const response = await handle(get("/api/x"), env(), { "/api/x": { GET: async () => new Response("x") } });
      expect(response.headers.has("content-security-policy")).toBe(false);
    });

    it("靜態檔、道具圖、預覽圖照舊原樣轉出去（那邊的標頭是 _headers 管的），回應不重包", async () => {
      const passthrough = new Response("asset");
      const one = { fetch: vi.fn(async () => passthrough) };
      expect(await handle(get("/support"), { ASSETS: one })).toBe(passthrough);
      expect(await handle(get("/api/nope"), { ASSETS: one }, {})).toBe(passthrough);
      expect(await handle(get("/arena/map.webp"), { ASSETS: fetcher("assets"), ITEMS: one })).toBe(passthrough);
      expect(await handle(get("/og/a.jpg"), { ASSETS: fetcher("assets"), OG: one })).toBe(passthrough);
    });

    describe("贊助付款五支（真的 route，沒設金鑰）：流程照舊、四條都在", () => {
      const KEYS = ["ECPAY_MERCHANT_ID", "ECPAY_HASH_KEY", "ECPAY_HASH_IV", "LINEPAY_CHANNEL_ID", "LINEPAY_CHANNEL_SECRET"];
      const withoutKeys = async (run: () => Promise<void>) => {
        for (const key of KEYS) vi.stubEnv(key, "");
        try {
          await run();
        } finally {
          vi.unstubAllEnvs();
        }
      };

      it("開綠界付款單：沒金鑰 303 回 /support?status=failed", () => withoutKeys(async () => {
        const response = await handle(post("/api/donate/ecpay", new URLSearchParams({ amount: "100" })), env());
        expect(response.status).toBe(303);
        expect(response.headers.get("location")).toBe("https://maplehelper.tw/support?status=failed&method=ecpay");
        expectFour(response);
      }));

      it("開綠界付款單：有金鑰回自動送出表單的那一頁，內容、no-store、noindex 都照舊", async () => {
        vi.stubEnv("ECPAY_MERCHANT_ID", "3002607");
        vi.stubEnv("ECPAY_HASH_KEY", "pwFHCqoQZGmho4w6");
        vi.stubEnv("ECPAY_HASH_IV", "EkRm7iFT261dpevs");
        try {
          const response = await handle(post("/api/donate/ecpay", new URLSearchParams({ amount: "100" })), env());
          expect(response.status).toBe(200);
          expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
          expect(response.headers.get("cache-control")).toBe("no-store");
          expect(response.headers.get("x-robots-tag")).toBe("noindex");
          expectFour(response);
          const html = await response.text();
          expect(html).toContain('<form id="pay" method="post" action="https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5">');
          expect(html).toContain('name="CheckMacValue"');
        } finally {
          vi.unstubAllEnvs();
        }
      });

      it("綠界背景通知：驗不過回 400 純文字 0|CheckMacValue Error（綠界看的是內容）", () => withoutKeys(async () => {
        const response = await handle(post("/api/donate/ecpay/notify", new URLSearchParams({ RtnCode: "1" })), env());
        expect(response.status).toBe(400);
        expect(response.headers.get("content-type")).toBe("text/plain");
        expect(await response.text()).toBe("0|CheckMacValue Error");
        expectFour(response);
      }));

      it("綠界付完導回：驗不過 303 回 /support?status=failed", () => withoutKeys(async () => {
        const response = await handle(post("/api/donate/ecpay/result", new URLSearchParams({ RtnCode: "1" })), env());
        expect(response.status).toBe(303);
        expect(response.headers.get("location")).toBe("https://maplehelper.tw/support?status=failed&method=ecpay");
        expectFour(response);
      }));

      it("開 LINE Pay 付款單、LINE Pay 付完導回：沒金鑰 303 回 /support?status=failed", () => withoutKeys(async () => {
        for (const request of [post("/api/donate/linepay", new URLSearchParams({ amount: "100" })), get("/api/donate/linepay/confirm?amount=100&transactionId=1")]) {
          const response = await handle(request, env());
          expect(response.status).toBe(303);
          expect(response.headers.get("location")).toBe("https://maplehelper.tw/support?status=failed&method=linepay");
          expectFour(response);
        }
      }));
    });

    it("分享連結（真的 route）200、302 都帶", async () => {
      expectFour(await handle(get("/api/avatar/share?s=2000&h=30030&f=20000&w=1040002"), env()));
      const redirect = await handle(get("/api/avatar/share?s=2000&f=20000&w=1040002"), env());
      expect(redirect.status).toBe(302);
      expectFour(redirect);
    });
  });

  it("十二支 API 都有接上（v2.22 加贊助五支、v2.79 加練功測速總覽）", async () => {
    const { ROUTES } = await import("./worker");
    expect(Object.keys(ROUTES).sort()).toEqual([
      "/api/avatar/share", "/api/boss/events", "/api/boss/intervals", "/api/boss/rooms",
      "/api/donate/ecpay", "/api/donate/ecpay/notify", "/api/donate/ecpay/result", "/api/donate/linepay", "/api/donate/linepay/confirm",
      "/api/speed/board", "/api/speed/overview", "/api/speed/runs",
    ]);
  });

  // v2.79 教訓：新加的 API 只放 src/app/api，沒登記在 worker.ts，Cloudflare 上就是 404（單元測試、建置都綠）
  it("src/app/api 底下每一支 route.ts 都登記在 ROUTES", async () => {
    const { ROUTES } = await import("./worker");
    const { readdirSync } = await import("node:fs");
    const { join, relative, sep } = await import("node:path");
    const root = join(process.cwd(), "src", "app");
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (entry.name === "route.ts") found.push("/" + relative(root, dir).split(sep).join("/"));
      }
    };
    walk(join(root, "api"));
    expect(found.sort()).toEqual(Object.keys(ROUTES).sort());
  });
});
