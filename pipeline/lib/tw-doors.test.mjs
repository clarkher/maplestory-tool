import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDoors, noEntryMaps } from "./tw-doors.mjs";

const isOpen = id => id < 900;
const door = (name, targetMapId, pt = 2) => ({ name, pt, x: 1, y: 1, targetMapId });
const run = (edges, v83Maps, upstreamMaps) => checkDoors(edges, { v83Maps, upstreamMaps, isOpen });

test("可疑的山丘：v83 有門、台服那張圖沒有這扇門，連線拿掉；出來的門還在；沒有別的入口就記成進不去", () => {
  const out = run(
    { 1: [[2, "west00", 0, 0], [3, "in00", 1673, -360]], 2: [[1, "east00", 5, 5]], 3: [[1, "out00", 0, 0]] },
    { 1: { p: [[2, "west00", "east00", 2, 0, 0], [3, "in00", "out00", 2, 1673, -360]] }, 2: { p: [[1, "east00", "west00", 2, 5, 5]] }, 3: { p: [[1, "out00", "in00", 2, 1, 1]] } },
    [{ id: 1, portals: [door("west00", 2)] }, { id: 2, portals: [door("east00", 1)] }, { id: 3, portals: [door("out00", 1)] }],
  );
  assert.deepEqual(out.edges, { 1: [[2, "west00", 0, 0]], 2: [[1, "east00", 5, 5]], 3: [[1, "out00", 0, 0]] });
  assert.deepEqual(out.gone, [[1, 3, "in00"]]);
  assert.deepEqual(noEntryMaps(out.edges, out.gone, isOpen), [3]);
});

test("同名的門在台服通到別張圖：拿掉；台服用別的門名通到同一張圖：留著", () => {
  const out = run({ 1: [[2, "in00", 9, 9], [3, "in02", 9, 9]] }, { 1: { p: [[2, "in00", "", 2, 9, 9], [3, "in02", "", 2, 9, 9]] } }, [{ id: 1, portals: [door("in00", 3)] }]);
  assert.deepEqual(out.edges[1], [[3, "in02", 9, 9]]);
});

test("腳本門（台服有門名、沒寫目的地）跟反推回來的：留著、門名加記號", () => {
  const out = run({ 1: [[2, "jobin00", 0, 0], [3, "st000", 0, 0]] }, { 1: { p: [] } }, [{ id: 1, portals: [door("jobin00", undefined, 7)] }]);
  assert.deepEqual(out.edges[1], [[2, "unsure:jobin00", 0, 0], [3, "unsure:st000", 0, 0]]);
  assert.deepEqual(out.gone, []);
});

test("門拿掉了，照它反推回來的那條也拿掉（嫩寶狩獵場Ⅰ跟岔道）", () => {
  const out = run({ 1: [[2, "out00", 9, 9]], 2: [[1, "in00", 0, 0]] }, { 1: { p: [[2, "out00", "in00", 2, 9, 9]] } }, [{ id: 1, portals: [door("east00", 4)] }, { id: 2, portals: [door("west00", 5)] }]);
  assert.deepEqual(out.edges, { 1: [], 2: [] });
});

test("沒得比的不動：台服沒有門清單、還沒開放的圖", () => {
  const edges = { 1: [[2, "in00", 9, 9]], 3: [[950, "in00", 9, 9]] };
  const v83Maps = { 1: { p: [[2, "in00", "", 2, 9, 9]] }, 3: { p: [[950, "in00", "", 2, 9, 9]] } };
  assert.deepEqual(run(edges, v83Maps, [{ id: 3, portals: [door("x", 7)] }]).edges, edges);
});
