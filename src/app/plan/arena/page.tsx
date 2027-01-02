import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { firstOpening } from "@/lib/arena/opening";
import { withOpenGraph } from "@/lib/seo";
import { staticCalcData } from "@/lib/static-data";
import { Arena, ArenaLoading } from "./Arena";
import { OpeningSpot } from "./Opening";

export const metadata: Metadata = withOpenGraph({
  title: "練功場｜填你的裝備，直接操控角色打怪看多痛",
  description: "楓之谷經典版練功場：填武器攻擊、能力值、技能等級，在網頁操控劍士、弓箭手、法師、盜賊打怪 60 秒，看每下多痛、幾次打死、10 分鐘多少經驗。",
  alternates: { canonical: "/plan/arena" },
});

export default function Page() {
  return (
    <div data-full-bleed>
      <h1 className="sr-only">楓之谷經典版練功場</h1>
      {/* 開場卡片的字建置時算好、寫進 html（OpeningSpot 在 Suspense 外面），不用等資料就畫得出來 */}
      <OpeningSpot first={firstOpening(staticCalcData())}>
        <Suspense fallback={<ArenaLoading />}>
          <Arena />
        </Suspense>
      </OpeningSpot>
      <div className="mx-auto max-w-3xl space-y-2 px-4 pt-6 text-[14px] leading-relaxed ink-soft">
        <h2 className="text-[18px] font-black text-[color:var(--ink)]">怎麼玩</h2>
        <p>按「換裝備」選職業、等級、武器，填衝卷後的武器攻擊，再挑一隻怪打 60 秒。同一個等級改一個數值再打一場，就看得出差多少：成績卡會把兩場並排，也記你的前五名。</p>
        <p>電腦用方向鍵走、左 Alt 跳、左 Ctrl 或 Z 攻擊、X 放第二招，走到繩子旁按上就能爬，按鍵可以自己換；手機按畫面上的按鈕。第二招在「換裝備」裡選。</p>
        <h2 className="pt-2 text-[18px] font-black text-[color:var(--ink)]">這裡的傷害怎麼算</h2>
        <p>每一下多少、出一招幾秒，跟<Link href="/plan/damage" className="font-bold text-[color:var(--sky)]">傷害計算機</Link>同一套公式：舊版國際服公式，經典版沒驗證。爆擊每下各自擲，怪的 HP、防禦、經驗照台服資料。</p>
        <p>走路速度、跳多高、打多遠、怪多久重生是為了好玩調的，不是遊戲裡的數字；被怪碰到只會彈開，不扣血。想知道自己在遊戲裡實際多快，用<Link href="/plan/speed" className="font-bold text-[color:var(--sky)]">練功測速</Link>。</p>
        <p>沒填命中就當每下都打中；在「複雜設定」填能力視窗的命中，打等級高的怪會照舊版公式打空。法師的命中公式各家說法不同，先不算。</p>
        <p>海盜還沒開，因為出手時間查不到。</p>
      </div>
    </div>
  );
}
