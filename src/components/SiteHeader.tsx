"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createFingerScroll, nextHeader, type HeaderMotion } from "@/lib/header-hide";
import brand from "@/lib/brand.gen.json";
import { activeNav, navItems } from "@/lib/nav";
import { MoonIcon, SunIcon } from "./Icons";

export function SiteHeader() {
  const pathname = usePathname();
  const { headerRef, hidden, reveal } = useHideOnSwipe(pathname);
  // 活動入口（楓葉衝卷）過期就收：第一次畫照建置時（0＝全部都在，跟伺服器畫的一樣），畫好後再照看的人的時鐘拿掉；每天兩次重建後建置時就不會有
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);

  return (
    // 手指往下滑時整條往上收，剛好收掉自己的高度：黏在它下面的那一列移一樣的距離，一起動、中間不裂開。
    // 只動 transform：切換白天／夜晚時邊框色、底色不要跟著漸變。用鍵盤移進來就出來
    <header
      ref={headerRef}
      onFocus={reveal}
      className={`sticky top-0 z-40 border-b border-[color:var(--paper-edge)] glass-fill transition-transform duration-200 ease-out${hidden ? " -translate-y-full" : ""}`}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center gap-1.5 px-3 py-2.5 min-[400px]:gap-2 sm:gap-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 tap-safe" aria-label="楓谷幫手首頁">
          {/* v3.37：畫面上只畫 30×30，原本每頁載 256×256 的原檔（125KB）；改載 128×128 的（16KB，scripts/brand-icons.mjs 產，畫出來跟原檔一樣） */}
          {/* eslint-disable-next-line @next/next/no-img-element -- 全站靜態輸出，不走 next/image */}
          <img
            src={brand.emblem}
            alt=""
            width={30}
            height={30}
            decoding="async"
            className="size-[30px] shrink-0"
          />
          {/* v2.01：品牌字底下小字「經典版」，一眼看出是經典版的站（使用者選 D2）；兩行疊著不加寬，導覽列量過的寬度不動 */}
          <span className="hidden flex-col leading-none min-[500px]:flex">
            <span className="text-[17px] font-black tracking-tight">楓谷幫手</span>
            <span className="mt-0.5 text-[11px] font-bold tracking-wide text-[color:var(--maple)]">經典版</span>
          </span>
        </Link>

        {/* 手機四顆：我的路線、攻略、地圖導航、查資料（v1.86；v1.18 起「算傷害」跟「練功測速」「楓幣匯率」一樣只在 768 寬以上出現）。v1.72（使用者選 1）：500 寬以下只留楓葉、四顆平分填滿，品牌字跟大按鈕 500 寬起才一起出現——原本 400 寬起就出現，400～487 寬把查資料擠出去；380 寬以下字 13px、按鈕左右 7px（360 寬才放得下）。v1.74：768～899 寬（平板直放）電腦版的按鈕全出來，品牌字留著、按鈕左右縮成 4px 再平分，不然查資料一樣被擠出去。每個寬度量過：scripts/verify/nav-fit.mjs */}
        <nav className="scroll-x -mx-1 flex flex-1 items-center gap-0.5 px-1 min-[500px]:gap-1" aria-label="主選單">
          {navItems(now).map(item => {
            const active = activeNav(pathname) === item.label;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  // v1.89（A 攻略工具）：目前這頁是深字＋底下一條 2px 橘線，不再是橘色膠囊；只有滑鼠移上去字才漸變
                  "shrink-0 flex-auto px-[7px] py-1.5 text-center text-[13px] font-bold hover:transition-colors min-[380px]:px-2 min-[380px]:text-sm min-[500px]:px-3 md:px-1 min-[56.25rem]:flex-none min-[56.25rem]:px-3",
                  active
                    ? "text-[color:var(--ink)] shadow-[inset_0_-2px_0_var(--maple)]"
                    : "text-[color:var(--ink-soft)] hover:text-[color:var(--ink)]",
                  item.desktopOnly ? "hidden md:inline-block" : "",
                ].join(" ")}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <ThemeToggle />
      </div>
    </header>
  );
}

/**
 * 手機上方被導覽列佔掉太多：手指往下滑時收起來，往上滑一點就出來（規則在 header-hide.ts）。
 * 網站自己捲（點一筆、按返回、重新整理回到原位）不收也不叫出來。
 * 會叫出來的時候：回到頁面最上面、換頁（新頁面照「導覽列在」放錨點和卡片，標題不會被蓋住）、用鍵盤移到導覽列上、
 * 手指收起來後改用觸控板或滑鼠滾輪往上捲。只有手指會收，桌機用滾輪不收。
 * 導覽列的高度、有沒有收起來，寫到 <html>（--header-h、data-header-hidden）：黏在導覽列下面的東西跟著走。
 */
function useHideOnSwipe(pathname: string) {
  const headerRef = useRef<HTMLElement>(null);
  const motion = useRef<HeaderMotion>({ hidden: false, lastY: 0, travel: 0 });
  const [hidden, setHidden] = useState(false);

  const reveal = useCallback(() => {
    motion.current = { ...motion.current, hidden: false, travel: 0 };
    setHidden(false);
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    // offsetHeight 不受收起來的位移影響，一直是導覽列本身的高度；量好存著，捲動時不用每次重量
    let height = header.offsetHeight;
    const measure = () => {
      height = header.offsetHeight;
      root.style.setProperty("--header-h", `${height}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);

    const finger = createFingerScroll(window);
    motion.current = { hidden: false, lastY: window.scrollY, travel: 0 };
    const onScroll = () => {
      const next = nextHeader(motion.current, { y: window.scrollY, byFinger: finger.scrolled(), headerHeight: height });
      if (next.hidden !== motion.current.hidden) setHidden(next.hidden);
      motion.current = next;
    };
    // 平板、觸控筆電用手指收起來之後改用觸控板、滑鼠滾輪往上捲：一樣叫得出來（只會叫出來，不會收）
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY < 0 && motion.current.hidden) reveal();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      observer.disconnect();
      finger.dispose();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
    };
  }, [reveal]);

  // 換頁：新的一頁從頂端開始、或按返回回到原位，都不是手指滑的，導覽列出來。
  // 要在新頁面捲到錨點、捲到卡片之前就拿掉收起來的記號（layout effect，導覽列排在 <main> 前面，比它們先跑），
  // 不然新頁面照「導覽列收著」放好位置，導覽列一回來就蓋住標題
  useLayoutEffect(() => {
    document.documentElement.removeAttribute("data-header-hidden");
    reveal();
  }, [pathname, reveal]);

  // 跟導覽列同一個畫面更新：黏在它下面的那一列才會一起動
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-header-hidden", hidden);
  }, [hidden]);

  return { headerRef, hidden, reveal };
}

function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(current);
    setReady(true);
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ms-theme", next);
    } catch {
      // 停用本機儲存時仍可切換，只是不會被記住
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="tap-safe grid size-10 shrink-0 place-items-center rounded-full text-[color:var(--ink-soft)] transition-colors hover:bg-[color:var(--maple-wash)] hover:text-[color:var(--ink)]"
      aria-label={theme === "dark" ? "切換為白天配色" : "切換為夜晚配色"}
      title={theme === "dark" ? "切換為白天配色" : "切換為夜晚配色"}
    >
      {ready && theme === "dark" ? <MoonIcon size={19} /> : <SunIcon size={19} />}
    </button>
  );
}
