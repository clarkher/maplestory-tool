"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadMeta } from "@/lib/data";
import { donateMethods } from "@/lib/donate";
import { footerLinks } from "@/lib/footer-links";
import { LEVEL_CAP } from "@/lib/jobs";
import { dataSyncedText } from "@/lib/format";
import type { Meta } from "@/lib/types";

/** meta.json 還沒讀到時頁尾先寫的地區（跟 pipeline/build.mjs 的 RELEASE.regions 一樣） */
const DEFAULT_REGIONS = ["楓之島", "維多利亞島", "天空之城", "冰原雪域", "廢礦區"];

/** 「楓之島、維多利亞島、天空之城、冰原雪域與廢礦區」：最後一個用「與」接 */
function regionsText(regions: string[]): string {
  return regions.length > 1 ? `${regions.slice(0, -1).join("、")}與${regions[regions.length - 1]}` : regions.join("");
}

export function SiteFooter() {
  const [meta, setMeta] = useState<Meta | null>(null);

  useEffect(() => {
    loadMeta().then(setMeta).catch(() => setMeta(null));
  }, []);

  // 寫我們實際抓上游資料的時間（台灣時間）；上游只改內容時它的產生時間不會動
  const syncedText = meta ? dataSyncedText(meta) : "";
  // 開放範圍讀 meta.json（管線的 RELEASE），改版時不用再回來改這句；還沒讀到時先用程式裡的上限跟目前的地區
  const levelCap = meta?.release.levelCap ?? LEVEL_CAP;
  const regions = regionsText(meta?.release.regions ?? DEFAULT_REGIONS);

  return (
    <footer className="mt-auto border-t border-[color:var(--paper-edge)] bg-[color:var(--glass)]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-2">
            <p className="font-bold">楓谷幫手</p>
            <p className="ink-soft leading-relaxed">
              台服《新楓之谷：經典版》的規劃工具，只收錄目前開放的內容（Lv.{levelCap}、三轉、
              {regions}）。這不是 Artale 也不是 GMS Classic。
              本站為玩家自製，與遊戲官方無關。
            </p>
            {meta ? (
              <p className="ink-faint text-xs leading-relaxed">
                遊戲版本 {meta.gameVersion ?? "—"}
                {syncedText ? ` · 資料更新 ${syncedText}` : ""}
              </p>
            ) : null}
          </div>

          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="頁尾選單">
            {footerLinks(donateMethods().length > 0).map(link => (
              <Link
                key={link.href}
                className="ink-soft hover:text-[color:var(--ink)]"
                href={link.href}
                {...(link.href === "/support" ? { "data-ga": "donate", "data-placement": "footer" } : {})}
              >
                {link.text}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
