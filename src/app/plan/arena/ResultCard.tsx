"use client";

/** 打完 60 秒的成績卡：打死幾隻、總傷害、最痛一下、跟上一場（或朋友）比、傳給朋友 */
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { compareText, tenMinutes, usesPerKill, type Run } from "@/lib/arena/score";

export type Outcome = { run: Run; last: Run | null; best: Run; isBest: boolean; shot: string | null; href: string; title: string; mob: string;
  /** 最好那場拿的武器、要不 miss 命中要多少（寫好的句子） */
  bestWith: string; accuracy: string };

export function ResultCard({ outcome, friend, expToNext, onAgain, onGear, onShared }: { outcome: Outcome; friend: Run | null; expToNext: number[]; onAgain: () => void; onGear: () => void; onShared: (method: string) => void }) {
  const [note, setNote] = useState("");
  // 時間到的那一刻多半還在狂按：0.9 秒內不收按鍵跟點擊，免得成績一閃就開下一場
  const [ready, setReady] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setReady(true), 900);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (ready && document.activeElement === title.current) again.current?.focus({ preventScroll: true });
  }, [ready]);
  const { run, last, best, isBest, shot, mob } = outcome;
  const uses = usesPerKill(run);
  const pace = tenMinutes(run, expToNext);
  const share = async () => {
    const text = `我用${outcome.title}，60 秒打死 ${run.kills} 隻${mob}，換你打打看`;
    if (window.matchMedia("(pointer: coarse)").matches && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "練功場", text, url: outcome.href });
        onShared("share");
      } catch {
        // 自己按掉分享視窗，不用說什麼
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${outcome.href}`);
      setNote("連結複製好了，貼給朋友，他打開就能用你的數值打");
      onShared("copy_link");
    } catch {
      setNote("複製不了，請直接複製網址列");
      window.history.replaceState(null, "", outcome.href);
    }
  };
  const against = friend
    ? run.kills === friend.kills ? `跟朋友一樣打死 ${friend.kills} 隻` : `朋友打死 ${friend.kills} 隻，你${run.kills > friend.kills ? "多" : "少"} ${Math.abs(run.kills - friend.kills)} 隻`
    : compareText(run, last);
  const cells: Array<[string, string]> = [["總傷害", run.damage.toLocaleString()], ["最痛一下", run.best.toLocaleString()], ["平均幾次打死", uses === null ? "沒打死" : `${uses.toFixed(1)} 次`], ["60 秒經驗", run.exp.toLocaleString()]];
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[rgb(20_12_8/0.6)] p-3">
      <section role="dialog" aria-modal="true" aria-label="這一場的成績" className="my-auto w-full max-w-[460px] rounded-[var(--radius-card)] bg-[color:var(--paper)] p-4 sm:p-5">
        <p className="text-[13px] font-bold ink-soft">{outcome.title}</p>
        <h2 ref={title} tabIndex={-1} className="outline-none text-[24px] font-black leading-tight sm:text-[28px]">60 秒打死 {run.kills} 隻{mob}</h2>
        {against ? <p className="mt-0.5 text-[14px] font-bold text-[color:var(--maple)]">{against}</p> : null}
        {shot ? <Image src={shot} alt="最痛那一下的畫面" width={480} height={216} unoptimized className="mt-2.5 h-auto max-h-[24svh] w-full rounded-md object-cover" /> : null}
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
          {cells.map(([name, value]) => (
            <div key={name}>
              <dt className="text-[12px] font-bold ink-soft">{name}</dt>
              <dd className="text-[20px] font-black tabular-nums leading-tight">{value}</dd>
            </div>
          ))}
        </dl>
        {run.kills > 0 ? (
          <p className="mt-3 rounded-lg bg-[color:var(--maple-wash)] px-3 py-2 text-[14px] font-bold">
            照這速度打 10 分鐘，約 {pace.exp.toLocaleString()} 經驗{pace.percent === null ? "" : `，是 ${run.level} 等升級經驗的 ${pace.percent < 0.1 ? "不到 0.1" : pace.percent.toFixed(1)}%`}
            <span className="block text-[12px] ink-soft">這裡的怪比較密，實際練功看地圖</span>
          </p>
        ) : <p className="mt-3 rounded-lg bg-[color:var(--maple-wash)] px-3 py-2 text-[14px] font-bold">一隻都沒打死，換一隻等級低一點的怪，或把武器攻擊調高再試</p>}
        <p className="mt-1.5 text-[12px] ink-soft">{isBest && last ? "這是你打這隻怪最好的一場" : isBest ? "" : `你最好的一場：打死 ${best.kills} 隻${outcome.bestWith}`}</p>
        <div className={`mt-3 grid grid-cols-2 gap-2 ${ready ? "" : "pointer-events-none"}`}>
          <button type="button" ref={again} onClick={onAgain} className="col-span-2 rounded-md bg-[color:var(--maple)] py-3 text-[16px] font-black text-[color:var(--on-accent)] hover:brightness-110">再打一場</button>
          <button type="button" onClick={onGear} className="rounded-md border border-[color:var(--paper-edge)] bg-[color:var(--glass-strong)] py-2.5 text-[15px] font-bold">換裝備再打</button>
          <button type="button" onClick={share} className="rounded-md border border-[color:var(--paper-edge)] bg-[color:var(--glass-strong)] py-2.5 text-[15px] font-bold">傳給朋友比</button>
        </div>
        <p role="status" className="mt-1.5 text-[12px] font-bold">{note}</p>
        <p className="text-[11px] ink-faint">傷害用舊版國際服公式算，經典版沒驗證；沒算 miss。{outcome.accuracy}</p>
      </section>
    </div>
  );
}
