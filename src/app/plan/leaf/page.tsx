import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/PlanShell";
import { LeafPlanner } from "./LeafPlanner";
import { withOpenGraph } from "@/lib/seo";

export const metadata: Metadata = withOpenGraph({
  title: "楓葉武器衝卷規劃器｜楓葉商會每天換什麼",
  // 日期照 src/lib/leaf-planner/calendar.ts（台服 11/12 公告）：掉幣 11/19～12/9、換東西到 12/16 23:59、12/17 00:00 硬幣跟卷軸失效
  description: "楓之谷經典版楓葉商會已結束（11/19～12/9 打幣、12/16 前兌換）。工具留著可以回頭算：選一把楓葉武器跟一種衝法，看每天換武器還是卷軸、最後攻擊多少、衝到幾以上的機會、楓幣要準備多少。",
  alternates: { canonical: "/plan/leaf" },
});

export default function Page() {
  return (
    <div className="space-y-3.5 py-3 sm:py-6">
      <header>
        <p className="text-[13px] font-bold ink-soft">楓葉商會已結束・11/19～12/9 打幣、12/16 前兌換</p>
        <h1 className="mt-1 text-[26px] font-black tracking-tight sm:text-[32px]">楓葉武器衝卷規劃器</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed ink-soft">
          活動結束了，硬幣跟卷軸 12/17 起不能用；工具留著，想回頭算當時怎麼衝、手上那把衝得好不好都可以。現在有什麼活動看
          <Link href="/guides" className="mx-1 font-bold text-[color:var(--sky)] underline underline-offset-4">攻略專區</Link>。
        </p>
      </header>
      <Suspense fallback={<LoadingBlock label="排日曆中…" />}>
        <LeafPlanner />
      </Suspense>
    </div>
  );
}
