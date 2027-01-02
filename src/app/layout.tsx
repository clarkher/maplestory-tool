import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_TC } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { HistoryScrollJump } from "@/components/HistoryScrollJump";
import { HomePrefetch } from "@/components/HomePrefetch";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { adsenseMeta } from "@/lib/ads";
import { restoreScrollBootstrap } from "@/lib/history-scroll";
import { HOME_TITLE, OG_BASE, SITE_ROBOTS, SITE_URL, TITLE_TEMPLATE, websiteLd } from "@/lib/seo";

const notoTC = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
  variable: "--font-noto-tc",
  display: "swap",
});

// 英文、數字用 Inter（v1.89 A 攻略工具）：字型堆疊排在 Noto 前面，中文字 Inter 沒有，自動落到 Noto
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  other: adsenseMeta(),
  title: {
    default: HOME_TITLE,
    template: TITLE_TEMPLATE,
  },
  description:
    "選職業、填等級，馬上知道現在去哪練、先解哪些任務、技能點哪個。29 個職業從 Lv.1 排到 Lv.120（等級上限 Lv.150，121 以上整理中），還會帶你一步步走過去。台服新楓之谷經典版專用。",
  keywords: ["新楓之谷經典版", "楓之谷", "練功地圖", "技能配點", "必解任務", "任務攻略", "轉職", "MapleStory Classic"],
  alternates: { canonical: "/" },
  openGraph: {
    ...OG_BASE,
    url: SITE_URL,
    title: "楓谷幫手｜楓之谷經典版 各職業升級路線",
    description: "選職業、填等級，馬上知道今天去哪練、技能點哪個、哪些任務順便解、材料先存什麼。",
  },
  // 不寫標題、說明：子頁會沿用 layout 的 twitter，寫了每一頁的 twitter:title 都是首頁這句；沒寫 X 改讀各頁自己的 og:title
  twitter: {
    card: "summary_large_image",
    images: ["/og.jpg"],
  },
  robots: SITE_ROBOTS,
  // Google Search Console 網域擁有權驗證（token 存在 ~/.claude/analytics-ids.json）
  verification: { google: "cl86r4pMdVHkk9oV0qw9WO577cGYmbrB05aSwjeFXww" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e12" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** 在 React 接手前先把主題套上去，避免深色模式的使用者看到一閃的白底。 */
const themeBootstrap = `(function(){try{var t=localStorage.getItem("ms-theme");if(!t){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=t==="dark"?"dark":"light";}catch(e){document.documentElement.dataset.theme="light";}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // globals.css 開了全站平滑捲動；Next 16 起要有 data-scroll-behavior，換頁捲回頂端才會直接跳，不會從底部一路滑上去
    <html lang="zh-Hant" className={`${inter.variable} ${notoTC.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
        {/* 瀏覽器自己還原捲動位置（上一頁、重新整理）不經過 Next：這段跟 HistoryScrollJump 讓它直接跳回原位 */}
        <script dangerouslySetInnerHTML={{ __html: restoreScrollBootstrap }} />
        {/* RSS（v2.23）：Google App 的「追蹤」跟閱讀器靠這行找到訂閱檔；寫在這裡每一頁都有（各頁的 alternates 會整包蓋掉 layout 的） */}
        <link rel="alternate" type="application/rss+xml" title="楓谷幫手｜楓之谷經典版攻略" href="/feed.xml" />
      </head>
      <body className="antialiased">
        <HistoryScrollJump />
        <GoogleAnalytics />
        {/* 結構化資料：告訴搜尋引擎這是什麼網站（各頁的麵包屑在頁面自己那裡）；放 body，<head> 只放畫面出來前要跑的程式 */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd()) }} />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:px-4 focus:py-2 focus:glass-solid"
        >
          跳到主要內容
        </a>
        <SiteHeader />
        {/* 至少一個螢幕高：第一格頁尾就在畫面外。不然伺服器畫的版本很短、頁尾在畫面裡，內容長出來時把它推走就算一次大位移（手機最高 0.33） */}
        <main id="main" className="mx-auto min-h-dvh w-full max-w-6xl px-4 pb-24 pt-4 sm:px-6">
          {children}
        </main>
        <SiteFooter />
        {/* 人在查資料、規劃頁時，背景先載首頁要的資料：之後點「我的路線」第一格就是完整路線（不畫任何東西） */}
        <HomePrefetch />
      </body>
    </html>
  );
}
