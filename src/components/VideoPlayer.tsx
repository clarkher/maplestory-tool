"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/Icons";
import { track } from "@/lib/analytics";
import { coverSrc } from "@/lib/videos";

/**
 * 影片區的播放器（v2.32）：先放站上自己的封面，點了才換成 YouTube 隱私加強模式（youtube-nocookie.com）的播放器。
 * 點之前不連 Google；框的比例先固定（正片 16:9、短影音 9:16），換播放器版面不跳。
 * 短影音的封面一排好幾支，手機上只有 151px 寬，在原地播看不清楚也按不到（v3.48）：點了改在畫面中間放大播，關掉就停。
 */
export function VideoPlayer({ id, title, kind, page, first }: {
  id: string;
  title: string;
  kind: "main" | "shorts";
  page: string;
  /**
   * 一進頁面就看得到的封面（v3.37）：不等捲到才載。"lcp" 是第一屏最大的那張（短影音第一支），再標優先載——
   * 原本每張都 lazy，瀏覽器要等版面排好才發現它，手機慢網路下最大內容繪製慢好幾秒。其他封面照舊 lazy。
   */
  first?: "lcp" | "eager";
}) {
  const [playing, setPlaying] = useState(false);
  const frame = (
    <iframe
      className="absolute inset-0 h-full w-full"
      src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
    />
  );
  const box = kind === "main" ? "aspect-video" : "aspect-[9/16]";
  return (
    <div className={`relative w-full overflow-hidden rounded-[var(--radius-card)] bg-black ${box}`}>
      {playing && kind === "shorts" ? <ShortsDialog title={title} onClose={() => setPlaying(false)}>{frame}</ShortsDialog> : null}
      {playing && kind === "main" ? frame : (
        <button
          type="button"
          className="group absolute inset-0 h-full w-full"
          aria-label={`播放：${title}`}
          onClick={() => {
            setPlaying(true);
            track("video_play", { kind, id, page });
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 全站靜態輸出，不走 next/image */}
          <img
            src={coverSrc(id)}
            alt=""
            loading={first ? "eager" : "lazy"}
            fetchPriority={first === "lcp" ? "high" : undefined}
            decoding="async"
            className="h-full w-full object-cover"
            width={kind === "main" ? 640 : 360}
            height={kind === "main" ? 360 : 640}
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-black/65 transition-transform group-hover:scale-110 group-focus-visible:scale-110">
              <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
                {/* 黑底半透明圓上的白色三角，不是實心橘按鈕，不用 --on-accent */}
                <path d="M8 5.5v13l11-6.5z" fill="white" />
              </svg>
            </span>
          </span>
        </button>
      )}
    </div>
  );
}

/**
 * 短影音放大播：瀏覽器內建的對話框（showModal），焦點關在裡面、按 Esc 或點旁邊的黑底就關。
 * 直的 9:16，寬度取「螢幕寬扣邊」跟「螢幕高扣標題列」裡放得下的那個，整支片都在畫面裡、不用捲。
 */
function ShortsDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={event => {
        // 點到的是對話框本身＝旁邊的黑底（裡面的內容把它蓋滿了）
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(calc(100vw-2rem),calc((100dvh-6rem)*9/16),26rem)] overflow-hidden rounded-[var(--radius-card)] bg-[color:var(--paper)] p-0 text-[color:var(--ink)] backdrop:bg-[rgb(0_0_0/0.8)]"
    >
      <div>
        <div className="flex items-center gap-2 pl-3.5">
          <p className="min-w-0 flex-1 truncate text-[14px] font-bold">{title}</p>
          <button type="button" onClick={onClose} className="grid size-12 shrink-0 place-items-center" aria-label="關閉影片">
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="relative aspect-[9/16] w-full bg-black">{children}</div>
      </div>
    </dialog>
  );
}
