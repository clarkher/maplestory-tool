import type { Metadata } from "next";
import Link from "@/components/PageLink";
import { notFound } from "next/navigation";
import { OpenUntil } from "@/components/atlas/OpenUntil";
import { AtlasCard, PlaceRows, QuestRows, ShopRows } from "@/components/atlas/rows";
import { SeoPage } from "@/components/SeoPage";
import { npcImage } from "@/lib/asset-paths";
import { mapRoute, mapSection, npcSummary, shopRows } from "@/lib/atlas-view";
import { npcLevelNote } from "@/lib/portal-text";
import { breadcrumbLd, clip, OG_BASE, ogImages, webPageLd, DETAIL_ROBOTS } from "@/lib/seo";
import type { AtlasNpc } from "@/lib/types";
import { staticAtlasMaps, staticGraph, staticItemNames, staticMaps, staticModified, staticNearestTown, staticNpcs, staticItemHref } from "@/lib/static-data";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return staticNpcs().map(npc => ({ id: String(npc.id) }));
}

function find(id: string) {
  return staticNpcs().find(npc => String(npc.id) === id);
}

function atlasMap(id: number) {
  return staticAtlasMaps().find(map => map.id === id);
}

const mapName = (id: number) => atlasMap(id)?.n;

/**
 * 「怎麼去：從<城鎮>出發，A → B。」跟地圖頁、/go 同一套路線；NPC 在好幾張圖就用第一張算得出路線的。
 * NPC 在城鎮裡、走不到就不寫（摘要本來就寫在哪）。要過傑夫的補「參考舊版資料」。
 */
function routeText(npc: AtlasNpc): string | null {
  for (const id of npc.maps) {
    const route = mapRoute(id, staticGraph(), staticMaps(), staticNearestTown());
    if (route) return route.gate ? `${route.text}${npcLevelNote(route.gate.npc, route.gate.minLevel)}` : route.text;
  }
  return null;
}

/** 開頭那段話：路線放最前面（搜尋「○○在哪、怎麼去」的人第一眼看到），接原本的摘要 */
function leadText(npc: AtlasNpc): string {
  const route = routeText(npc);
  const summary = npcSummary(npc, mapName);
  return route ? `${route}${summary}` : summary;
}

/** 標題只寫這個 NPC 真的有的（v2.08）：沒賣東西不寫「賣什麼」、沒任務不寫「任務」，搜「○○怎麼去」也對得到 */
function npcTitle(npc: AtlasNpc): string {
  const what = [shopRows(npc.shop).length ? "賣什麼" : "", npc.quests?.length ? "任務" : ""].filter(Boolean);
  return `${npc.n}｜在哪、怎麼去${what.length ? `、${what.join("、")}` : ""}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const npc = find((await params).id);
  if (!npc) return {};
  const path = `/db/npcs/${npc.id}`;
  const description = clip(leadText(npc));
  return {
    title: npcTitle(npc),
    description,
    alternates: { canonical: path },
    robots: DETAIL_ROBOTS,
    openGraph: { ...OG_BASE, title: `${npc.n}｜楓谷幫手`, description, url: path, images: ogImages(path, npc.n) },
  };
}

const chipClass =
  "inline-flex min-h-6 items-center rounded-md border border-[color:var(--paper-edge)] px-2.5 text-xs font-extrabold";

export default async function Page({ params }: Props) {
  const npc = find((await params).id);
  if (!npc) notFound();
  const path = `/db/npcs/${npc.id}`;
  const summary = leadText(npc);
  const itemNames = staticItemNames();

  const places = npc.maps.flatMap(id => {
    const map = atlasMap(id);
    if (!map) return [];
    const sub = mapSection(map);
    return [{ id: map.id, n: map.n, sub: sub || undefined }];
  });
  const lines = shopRows(npc.shop);
  const shopCard = lines.length ? (
    <AtlasCard title="賣什麼" sub={`共 ${lines.length} 樣・參考舊版資料，價格以遊戲裡為準`}>
      <ShopRows lines={lines} nameOf={id => itemNames.get(id) ?? `道具 ${id}`} hrefOf={staticItemHref} />
    </AtlasCard>
  ) : null;
  // 整家都是活動店（行商人、祭典管理員）：最後一樣也過期了，整張卡在瀏覽器裡收掉，不會剩一個空的「賣什麼」
  const lastEnd = lines.length && lines.every(line => line.e) ? lines.map(line => line.e!).sort().at(-1) : undefined;

  return (
    <SeoPage
      trail={[{ name: "查資料・NPC", path: "/db/npcs" }, { name: npc.n, path }]}
      kicker="NPC"
      title={npc.n}
      image={npc.img ? npcImage(npc.id) : undefined}
      imageSize={84}
      chips={
        npc.maps.length ? (
          <Link href={`/go?to=${npc.maps[0]}`} className={`${chipClass} tap-safe text-[color:var(--maple)] hover:border-[color:var(--maple)]`}>
            帶我去
          </Link>
        ) : undefined
      }
      lead={summary}
      jsonLd={[
        breadcrumbLd([{ name: "NPC", path: "/db/npcs" }, { name: npc.n, path }]),
        webPageLd({ name: `${npc.n}｜NPC 資料`, path, description: clip(summary), modified: staticModified() }),
      ]}
    >
      {places.length ? (
        <AtlasCard title="在哪">
          <PlaceRows places={places} />
        </AtlasCard>
      ) : null}

      {shopCard && lastEnd ? <OpenUntil end={lastEnd}>{shopCard}</OpenUntil> : shopCard}

      <AtlasCard title="任務">
        {npc.quests?.length ? (
          <QuestRows quests={npc.quests} />
        ) : (
          <p className="text-sm ink-soft">這個 NPC 沒有任務</p>
        )}
      </AtlasCard>
    </SeoPage>
  );
}
