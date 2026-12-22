import type { Metadata } from "next";
import Link from "@/components/PageLink";
import { notFound } from "next/navigation";
import { SeoBars, SeoLinks, SeoPage, SeoSection, SeoStats } from "@/components/SeoPage";
import { mapHref } from "@/lib/atlas-view";
import { monsterImage } from "@/lib/asset-paths";
import { elementalNotes, formatNumber } from "@/lib/format";
import { monsterMaps } from "@/lib/monster-view";
import { breadcrumbLd, clip, monsterSummary, monsterTitle, OG_BASE, ogImages, webPageLd, DETAIL_ROBOTS } from "@/lib/seo";
import { staticAtlasIndex, staticItemHref, staticItemNames, staticMaps, staticModified, staticMonsters, staticQuests } from "@/lib/static-data";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return staticMonsters().map(monster => ({ id: String(monster.id) }));
}

function find(id: string) {
  return staticMonsters().find(monster => String(monster.id) === id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const monster = find((await params).id);
  if (!monster) return {};
  const path = `/db/monsters/${monster.id}`;
  const description = clip(monsterSummary(monster, staticMaps()));
  return {
    title: monsterTitle(monster, staticMaps()),
    description,
    alternates: { canonical: path },
    robots: DETAIL_ROBOTS,
    openGraph: { ...OG_BASE, title: `${monster.n}｜楓谷幫手`, description, url: path, images: ogImages(path, monster.n) },
  };
}

export default async function Page({ params }: Props) {
  const monster = find((await params).id);
  if (!monster) notFound();
  const maps = staticMaps();
  const atlasIndex = staticAtlasIndex();
  const itemNames = staticItemNames();
  const path = `/db/monsters/${monster.id}`;
  const summary = monsterSummary(monster, maps);
  const { rows: mapRows } = monsterMaps(monster, maps);
  const drops = monster.drops.filter(id => itemNames.has(id));
  const elements = elementalNotes(monster.el);
  // 要打這隻怪的任務
  const quests = staticQuests().filter(quest => quest.needMobs?.some(mob => mob.id === monster.id));

  return (
    <SeoPage
      trail={[{ name: "查資料・怪物", path: "/db/monsters" }, { name: monster.n, path }]}
      title={monster.n}
      lead={summary}
      image={monsterImage(monster.id)}
      toolHref={`/db/monsters?id=${monster.id}`}
      toolLabel="一鍵帶路到刷怪點"
      jsonLd={[
        breadcrumbLd([{ name: "怪物", path: "/db/monsters" }, { name: monster.n, path }]),
        webPageLd({ name: `${monster.n}｜怪物資料`, path, description: clip(summary), modified: staticModified() }),
      ]}
    >
      <SeoStats
        accent={3}
        rows={[
          ["等級", monster.lv ?? "—"],
          ["HP", formatNumber(monster.hp)],
          ["經驗", formatNumber(monster.exp)],
          ["物理攻擊", monster.pad],
          ["物理防禦", monster.pdd],
          ["魔法攻擊", monster.mad],
          ["魔法防禦", monster.mdd],
          ["命中", monster.acc],
          ["迴避", monster.eva],
          ["移動速度", monster.spd],
          ["不死", monster.und ? "是" : "否"],
        ]}
      />

      {elements.length ? (
        <SeoSection title="屬性抗性">
          <p className="text-sm">{elements.map(element => `${element.element}${element.text}`).join("、")}</p>
        </SeoSection>
      ) : null}

      {/* 電腦版出沒地圖、掉落物左右兩欄（v1.99 照候選圖 A-mob）；只有一邊就照舊佔滿 */}
      <div className={`grid gap-4${mapRows.length && drops.length ? " lg:grid-cols-2 lg:items-start" : ""}`}>
        {mapRows.length ? (
          <SeoSection title={`出沒地圖：哪裡最多（${mapRows.length} 張）`}>
            <SeoBars
              rows={mapRows.map(row => ({
                // 有地圖頁連地圖頁（頁上有帶我去），沒有照舊連帶路
                href: mapHref(row.id, atlasIndex),
                text: maps[String(row.id)].zh,
                value: row.spawns || undefined,
                unit: "個刷怪點",
              }))}
            />
          </SeoSection>
        ) : null}

        {drops.length ? (
          <SeoSection title={`掉落物（${drops.length} 樣，官方未公開機率）`}>
            <SeoLinks links={drops.map(id => ({ href: staticItemHref(id), text: itemNames.get(id)! }))} />
          </SeoSection>
        ) : null}
      </div>

      {quests.length ? (
        <SeoSection title="要打這隻怪的任務">
          <SeoLinks links={quests.map(quest => ({ href: `/db/quests/${quest.id}`, text: quest.n }))} />
        </SeoSection>
      ) : null}

      {/* 小遊戲入口（v2.44 名字變怪物） */}
      <p className="text-sm">
        <Link href="/plan/rename" className="font-bold text-[color:var(--sky)] underline-offset-4 hover:underline">
          用你的 ID 變一隻看看 →
        </Link>
      </p>
    </SeoPage>
  );
}
