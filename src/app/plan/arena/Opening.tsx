"use client";

/**
 * 開場那張卡（「60 秒打死幾隻…？」）的位置（v3.50）。
 *
 * 以前這張卡要等程式跑起來、六個資料檔、職業攻略、地圖都到齊才畫，手機慢網路會先看到一片藍。
 * 現在：第一次來的人會看到的字建置時就算好（lib/arena/opening.ts），寫在 html 裡，一進頁面就有；
 * 資料到齊以後 Arena 用 <Opening> 把真的內容送到同一個位置——同一批節點，字沒變就不重畫、版面不動。
 *
 * 一定要放在 page 的 Suspense 外面：Arena 用 useSearchParams，Suspense 裡面的東西 html 只有載入畫面，
 * 瀏覽器接手時還會整塊換成新節點（瀏覽器會把新節點當成另一次「最大內容」，時間又被算到資料載完之後）。
 */
import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { OpeningText } from "@/lib/arena/opening";

const Feed = createContext<(card: ReactNode) => void>(() => {});
const never = () => () => {};

/**
 * html 裡的字是給第一次來的人看的。存過角色、練功場設定、計算機設定，或網址帶著職業、造型、朋友成績的人，
 * 資料到了會是別的怪、別的職業：畫出來前先標 data-arena-mine，globals.css 把 data-first 的字藏起來（位置留著），
 * 等自己的那份到了才顯示，不先閃別人的。
 */
const MARK_MINE = `(function(){try{var s=localStorage;if(s.getItem("ms-profile")||s.getItem("ms-arena")||s.getItem("ms-damage")||s.getItem("ms-arena-sound")||location.hash.length>1||/[?&](job|look)=/.test(location.search))document.currentScript.parentElement.setAttribute("data-arena-mine","")}catch(e){}})();`;

/** 包住整個遊戲畫面：開場卡片疊在上面，位置跟以前在 Stage 裡面一樣 */
export function OpeningSpot({ first, children }: { first: OpeningText; children: ReactNode }) {
  // undefined＝Arena 還沒送（畫建置時算好的那張）；null＝現在不要卡（開打了、開著面板、出錯）
  const [fed, setFed] = useState<ReactNode | undefined>(undefined);
  // 從 html 接手的那一次才有上面那段行內程式；站內換頁進來的沒有（React 在瀏覽器建的 script 不會跑），一律先藏字
  const hydrating = useSyncExternalStore(never, () => false, () => true);
  const [fromHtml] = useState(hydrating);
  return (
    <Feed value={setFed}>
      <div className="relative overflow-clip" data-arena data-arena-mine={fromHtml ? undefined : ""} suppressHydrationWarning>
        {fromHtml ? <script dangerouslySetInnerHTML={{ __html: MARK_MINE }} /> : null}
        {children}
        {fed === undefined ? (
          <OpeningCard>
            <Ask first monster={first.monster} sub={first.title} note={first.note} label="練功場準備中…" off />
          </OpeningCard>
        ) : fed}
      </div>
    </Feed>
  );
}

/** Arena 把現在該顯示的卡片送到 OpeningSpot（null＝不顯示）；自己不畫東西 */
export function Opening({ children }: { children: ReactNode }) {
  const feed = useContext(Feed);
  useLayoutEffect(() => feed(children));
  useLayoutEffect(() => () => feed(null), [feed]);
  return null;
}

export function OpeningCard({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-x-3 top-[24%] flex justify-center [@media(max-height:460px)]:inset-y-2 [@media(max-height:460px)]:overflow-y-auto">
      <div className="my-auto w-full max-w-[400px] rounded-[var(--radius-card)] bg-[color:var(--paper)] p-4 text-center">{children}</div>
    </div>
  );
}

/** 卡片內容：問句、這一場的職業武器招式、兩顆按鈕。html 裡那份跟資料到齊後那份都用這個，節點才對得起來 */
export function Ask({ monster, sub, note, label, off, first, onStart, onGear, children }: {
  monster: string | undefined; sub: string; note: string | null; label: string;
  /** 還不能開打 */
  off: boolean;
  /** html 裡那份：字是第一次來的人的，按鈕還不能按 */
  first?: boolean;
  onStart?: () => void; onGear?: () => void; children?: ReactNode;
}) {
  const mark = first ? { "data-first": "" } : null;
  return (
    <>
      <p {...mark} className="text-[19px] font-black leading-snug">60 秒打死幾隻{monster}？</p>
      <p {...mark} className="mt-0.5 text-[13px] font-bold ink-soft">{sub}</p>
      {note ? <p {...mark} className="mt-1 text-[13px] font-bold text-[color:var(--gold)]">{note}</p> : null}
      <button type="button" onClick={onStart} disabled={off} className="mt-3 w-full rounded-md bg-[color:var(--maple)] py-3 text-[17px] font-black text-[color:var(--on-accent)] hover:brightness-110 disabled:opacity-60">
        {/* 換字時整個換掉（key）：同一個文字節點改字，置中的字會移位，被瀏覽器記成版面跳動 */}
        <span key={label}>{label}</span>
      </button>
      <button type="button" onClick={onGear} disabled={first} className="mt-2 w-full rounded-md border border-[color:var(--paper-edge)] py-2.5 text-[15px] font-bold disabled:opacity-60">先填我的裝備</button>
      {children}
    </>
  );
}
