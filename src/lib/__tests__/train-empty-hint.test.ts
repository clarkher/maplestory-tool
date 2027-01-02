/**
 * v3.44：練功推薦排不出圖時的說明、關於頁的版本說明，數字都照站上資料算。
 * 以前練功推薦寫死「怪物圖鑑目前收錄到 Lv.180」，實際資料最高 Lv.100（Lv.180 是客戶端原始檔，站上已經濾掉）。
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { dataGapNote } from "@/lib/data-gap";
import { planTraining, trainEmptyHint } from "@/lib/planner";
import type { Meta, Monster, Profile, TrainingRow } from "@/lib/types";

const file = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const json = <T>(path: string) => JSON.parse(fs.readFileSync(file(path), "utf8")) as T;

const row = (lv: number, lvMax: number) => ({ m: lv, lv, lvMin: lv, lvMax, mobs: [] }) as unknown as TrainingRow;
const mob = (lv: number) => ({ id: lv, lv }) as unknown as Monster;

describe("trainEmptyHint：排不出練功圖時說的話", () => {
  const training = [row(20, 25), row(80, 90)];
  const monsters = [mob(10), mob(90), mob(100)];

  it("數字是算出來的：練功圖裡最高的怪、圖鑑最高的怪", () => {
    const hint = trainEmptyHint(105, training, monsters);
    expect(hint).toContain("Lv.90");
    expect(hint).toContain("Lv.100");
    expect(hint).not.toContain("180");
    // 資料換了，數字跟著換
    expect(trainEmptyHint(105, [row(60, 70)], [mob(75)])).toMatch(/Lv\.70.*Lv\.75/);
  });

  it("等級比練功圖的怪都高：講是等級高出太多", () => {
    expect(trainEmptyHint(105, training, monsters)).toContain("高太多");
    expect(trainEmptyHint(105, training, monsters)).not.toContain("還在整理");
  });

  it("Lv.121 以上：講還在整理，不說成是等級的問題", () => {
    for (const level of [121, 130, 150]) {
      expect(trainEmptyHint(level, training, monsters), `Lv.${level}`).toContain("Lv.121 以上的練功圖還在整理");
    }
  });

  it("等級沒有比怪高卻排不出來：不說高太多", () => {
    const hint = trainEmptyHint(5, training, monsters);
    expect(hint).not.toContain("高太多");
    expect(hint).not.toContain("還在整理");
  });

  it("沒有資料就不報數字", () => {
    expect(trainEmptyHint(50, [], [])).not.toMatch(/Lv\.\d/);
  });

  it("站上現在的資料：寫的數字就是資料裡的最大值", () => {
    const training = json<TrainingRow[]>("public/data/training.json");
    const monsters = json<Monster[]>("public/data/monsters.json");
    const mapTop = Math.max(...training.map(r => r.lvMax));
    const bookTop = Math.max(...monsters.map(m => m.lv ?? 0));
    // 真的會走到這句話：上限等級的角色排不出圖
    const profile = { level: 150, job: 111 } as unknown as Profile;
    expect(planTraining(profile, training, new Map(monsters.map(m => [m.id, m])), 24)).toEqual([]);
    const hint = trainEmptyHint(150, training, monsters);
    expect(hint).toContain(`Lv.${mapTop}`);
    expect(hint).toContain(`Lv.${bookTop}`);
  });
});

describe("dataGapNote：遊戲資料比官方開放的內容舊時照實說", () => {
  const meta = json<Meta>("public/data/meta.json");

  it("現在的資料：寫得出版本、日期和缺到哪一級", () => {
    const note = dataGapNote(meta);
    expect(note).not.toBeNull();
    expect(note).toContain(meta.release.version);
    expect(note).toContain(`Lv.${(meta.release.monsterLevelCap ?? 0) + 1}`);
    expect(note).toContain(String(meta.gameVersion));
    expect(note).toContain(String(meta.dataGeneratedAt).slice(0, 10));
    // 官方 12/31 開機公告（Bid=84619）寫的 V003 開放內容
    expect(note).toContain("試煉洞窟");
    expect(note).toContain("昏暗坑道");
  });

  it("資料跟上了（沒有另外擋怪物等級）就不寫", () => {
    const release = { ...meta.release, monsterLevelCap: undefined };
    expect(dataGapNote({ ...meta, release })).toBeNull();
    expect(dataGapNote({ ...meta, release: { ...meta.release, monsterLevelCap: meta.release.levelCap } })).toBeNull();
  });
});
