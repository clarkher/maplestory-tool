import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { RELEASES, readActiveRelease, writeActiveRelease } from "./release.mjs";

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "release-")), "release.json");

test("V001 維持開服時的開放範圍", () => {
  const release = RELEASES.V001;
  assert.equal(release.levelCap, 100);
  assert.equal(release.maxAdvancementOrder, 2);
  assert.deepEqual(release.regions, ["楓之島", "維多利亞島"]);
  assert.ok(!release.mapRegions.includes("冰原雪域"));
  assert.ok(!release.mapRegions.includes("廢礦"));
});

test("V002 放行冰原雪域與廢礦、三轉、Lv.120", () => {
  const release = RELEASES.V002;
  assert.equal(release.version, "V002");
  assert.equal(release.levelCap, 120);
  assert.equal(release.maxAdvancementOrder, 3);
  for (const region of ["冰原雪域", "廢礦"]) assert.ok(release.mapRegions.includes(region), region);
  for (const region of RELEASES.V001.mapRegions) assert.ok(release.mapRegions.includes(region), `V002 不該少掉 ${region}`);
});

test("V002 排除殘暴炎魔祭壇（炎魔 Lv.140 超過上限）", () => {
  assert.ok(RELEASES.V002.excludeMaps.includes(280030000));
  assert.deepEqual(RELEASES.V001.excludeMaps ?? [], []);
});

test("V002 補上兩個新村莊的名稱，名稱待更新只限新開放的地區", () => {
  assert.equal(RELEASES.V002.nameFallbacks[200000000], "天空之城");
  assert.equal(RELEASES.V002.nameFallbacks[211000000], "冰原雪域");
  assert.deepEqual(RELEASES.V002.pendingNameRegions, ["冰原雪域", "廢礦"]);
  assert.deepEqual(RELEASES.V001.nameFallbacks, {});
  assert.deepEqual(RELEASES.V001.pendingNameRegions, []);
});

test("沒有旗標檔時用 V001", () => {
  const release = readActiveRelease(tmpFile());
  assert.equal(release.version, "V001");
});

test("寫入旗標檔後讀得回來，並保留是哪則公告觸發的", () => {
  const file = tmpFile();
  writeActiveRelease("V002", { bulletinId: "84001", title: "1015 開機公告" }, file);
  const release = readActiveRelease(file);
  assert.equal(release.version, "V002");
  assert.equal(release.levelCap, 120);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).openedBy.bulletinId, "84001");
});

test("旗標檔寫了不存在的版本要直接報錯，不要默默退回", () => {
  const file = tmpFile();
  fs.writeFileSync(file, JSON.stringify({ active: "V999" }));
  assert.throws(() => readActiveRelease(file), /V999/);
  assert.throws(() => writeActiveRelease("V999", {}, file), /V999/);
});
