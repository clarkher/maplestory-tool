"use client";

/** 打完 60 秒的成績卡：打死幾隻、總傷害、最痛一下、跟上一場（或朋友）比、傳給朋友 */
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "@/components/Icons";
import { changes, compareText, mostlyMissed, tenMinutes, usesPerKill, type Run } from "@/lib/arena/score";
import { saveCard } from "./save-card";

export type Outcome = { run: Run; last: Run | null; best: Run; isBest: boolean; top: Run[]; shot: string | null; href: string; title: string; mob: string;
  /** 最好那場拿的武器、要不 miss 命中要多少（寫好的句子） */
  bestWith: string; accuracy: string;
  /** 那一場拿什麼、用哪招（「狼牙，攻擊 60・雙飛斬」） */
  gear: (run: Run) => string };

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
  const { run, last, best, isBest, shot, mob, top, gear } = outcome;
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
  // 有並排表時，總傷害跟最痛一下看表就好，上面不重複放
  const cells: Array<[string, string]> = [["總傷害", run.damage.toLocaleString()], ["最痛一下", run.best.toLocaleString()], ["平均幾次打死", uses === null ? "沒打死" : `${uses.toFixed(1)} 次`], ["最長連殺", `${run.streak ?? 0} 隻`], run.missed ? ["打空", `${run.missed} 下`] : ["60 秒經驗", run.exp.toLocaleString()]];
  // 跟朋友比；自己的就跟上一場比，換過武器、數值或招式才並排（一樣的看上面那句就夠）
  const changed = (entry: Run) => entry.weaponId !== run.weaponId || entry.power !== run.power || (entry.skillId !== undefined && entry.skillId !== run.skillId) || changes(run, entry).length > 0;
  const other = friend ?? (last && changed(last) ? last : null);
  const rows: Array<[string, (entry: Run) => string]> = [["用什麼", gear], ["打死", entry => `${entry.kills} 隻`], ["總傷害", entry => entry.damage.toLocaleString()], ["最痛一下", entry => entry.best.toLocaleString()]];
  const differs = other ? changes(run, other).slice(0, 4) : [];
  const save = async () => {
    try {
      const how = await saveCard({ title: outcome.title, head: `60 秒打死 ${run.kills} 隻${mob}`, cells, shot });
      if (!how) return;
      if (how === "download") setNote("圖存好了，在下載資料夾");
      onShared(`image_${how}`);
    } catch {
      setNote("圖存不了，直接截圖也可以");
    }
  };
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[rgb(20_12_8/0.6)] p-3">
      <section role="dialog" aria-modal="true" aria-label="這一場的成績" className="my-auto w-full max-w-[460px] rounded-[var(--radius-card)] bg-[color:var(--paper)] p-4 sm:p-5">
        <p className="text-[13px] font-bold ink-soft">{outcome.title}</p>
        <h2 ref={title} tabIndex={-1} className="outline-none text-[24px] font-black leading-tight sm:text-[28px]">60 秒打死 {run.kills} 隻{mob}</h2>
        {against ? <p className="mt-0.5 text-[14px] font-bold text-[color:var(--maple)]">{against}</p> : null}
        {shot ? <Image src={shot} alt="最痛那一下的畫面" width={480} height={216} unoptimized className="mt-2.5 h-auto max-h-[24svh] w-full rounded-md object-cover" /> : null}
        <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2">
          {(other ? cells.slice(2) : cells).map(([name, value]) => (
            <div key={name}>
              <dt className="text-[12px] font-bold ink-soft">{name}</dt>
              <dd className="text-[18px] font-black sm:text-[20px] tabular-nums leading-tight">{value}</dd>
            </div>
          ))}
        </dl>
        {other ? (
          <table data-arena-versus className="mt-3 w-full table-fixed text-left text-[13px]">
            <thead><tr className="text-[12px] ink-soft"><th className="w-[4.6em] py-1"><span className="sr-only">項目</span></th><th className="py-1 font-black text-[color:var(--maple)]">這一場</th><th className="py-1 font-bold">{friend ? "朋友" : "上一場"}</th></tr></thead>
            <tbody>
              {[...rows.slice(0, 1).map(([name, text]) => [name, text(run), text(other)]), ...differs, ...rows.slice(1).map(([name, text]) => [name, text(run), text(other)])].map(([name, mine, theirs]) => (
                <tr key={name} className="border-t border-[color:var(--paper-edge)] align-top"><th className="py-1 font-bold ink-soft">{name}</th><td className="py-1 pr-2 font-black tabular-nums">{mine}</td><td className="py-1 font-bold tabular-nums">{theirs}</td></tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {run.kills > 0 ? (
          <p className="mt-3 rounded-lg bg-[color:var(--maple-wash)] px-3 py-2 text-[14px] font-bold">
            照這速度打 10 分鐘，約 {pace.exp.toLocaleString()} 經驗{pace.percent === null ? "" : `，是 ${run.level} 等升級經驗的 ${pace.percent < 0.1 ? "不到 0.1" : pace.percent.toFixed(1)}%`}
            <span className="block text-[12px] ink-soft">這裡的怪比較密，實際練功看地圖</span>
          </p>
        ) : <p className="mt-3 rounded-lg bg-[color:var(--maple-wash)] px-3 py-2 text-[14px] font-bold">{mostlyMissed(run) ? "命中不夠，幾乎都打空：換一隻等級低一點的怪，或把命中加上去再試" : "一隻都沒打死，換一隻等級低一點的怪，或把武器攻擊調高再試"}</p>}
        <p className="mt-1.5 text-[12px] ink-soft">{isBest && last ? "這是你打這隻怪最好的一場" : isBest ? "" : `你最好的一場：打死 ${best.kills} 隻${outcome.bestWith}`}</p>
        {top.length > 1 ? (
          <details className="group mt-1.5 text-[13px]">
            <summary className="flex cursor-pointer list-none items-center gap-1 py-1 font-bold text-[color:var(--sky)] [&::-webkit-details-marker]:hidden">我的前 {top.length} 名<ChevronDown size={16} className="transition-transform group-open:rotate-180" /></summary>
            <ol className="divide-y divide-[color:var(--paper-edge)]">
              {top.map((entry, index) => (
                <li key={index} className={`flex gap-2 py-1 ${entry === run ? "font-black text-[color:var(--maple)]" : "font-bold"}`}>
                  <span className="w-4 shrink-0 tabular-nums">{index + 1}</span><span className="min-w-0 flex-1">{gear(entry)}</span><span className="shrink-0 tabular-nums">{entry.kills} 隻・{entry.damage.toLocaleString()}</span>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
        <div className={`sticky -bottom-3 -mx-4 mt-2 grid grid-cols-3 gap-2 bg-[color:var(--paper)] px-4 py-2 sm:-mx-5 sm:px-5 ${ready ? "" : "pointer-events-none"}`}>
          <button type="button" ref={again} onClick={onAgain} className="col-span-3 rounded-md bg-[color:var(--maple)] py-3 text-[16px] font-black text-[color:var(--on-accent)] hover:brightness-110">再打一場</button>
          <button type="button" onClick={onGear} className="rounded-md border border-[color:var(--paper-edge)] bg-[color:var(--glass-strong)] py-2.5 text-[15px] font-bold">換武器比</button>
          <button type="button" onClick={share} className="rounded-md border border-[color:var(--paper-edge)] bg-[color:var(--glass-strong)] py-2.5 text-[15px] font-bold">傳給朋友</button>
          <button type="button" onClick={save} className="rounded-md border border-[color:var(--paper-edge)] bg-[color:var(--glass-strong)] py-2.5 text-[15px] font-bold">存成圖</button>
        </div>
        <p role="status" className="mt-1.5 text-[12px] font-bold">{note}</p>
        <p className="text-[11px] ink-faint">傷害用舊版國際服公式算，經典版沒驗證。{outcome.accuracy}</p>
      </section>
    </div>
  );
}
