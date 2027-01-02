// 客戶端 bundle 現在抽不抽得出來：只讀每個檔的前 12 個位元組統計，不解密、不寫檔。用法見 README「客戶端抽檔現況」。
//   npm run client:check                       （預設找 ~/Games/MapleStoryClassic）
//   npm run client:check -- "<客戶端資料夾>"     （裡面要有 Maplestory_Classic_Data）
// 結果：全部是 UnityFS → 結束碼 0，可以照 README 用 decomp.mjs／wzjs.mjs 抽；有被包起來的 → 結束碼 1，列出原因。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** 3.0.1 客戶端（2026-12）起每個 bundle 開頭的 4 個位元組；以前是 "UnityFS\0" */
export const WRAPPED_MAGIC = Buffer.from([0xa4, 0xac, 0xef, 0x29]);

/**
 * 看一個 bundle 開頭是哪一種：
 * - unityfs：以前的格式，decomp.mjs 解得開
 * - wrapped：開頭是 WRAPPED_MAGIC，後面兩個整數是「原本檔頭幾個位元組」「加密後幾個位元組」（4096／4112；小檔是整個檔）
 * - unknown：兩種都不是
 */
export function bundleKind(head) {
  if (head.length >= 7 && head.toString("latin1", 0, 7) === "UnityFS") return { kind: "unityfs" };
  if (head.length >= 12 && head.subarray(0, 4).equals(WRAPPED_MAGIC)) {
    return { kind: "wrapped", plain: head.readUInt32LE(4), cipher: head.readUInt32LE(8) };
  }
  return { kind: "unknown", magic: head.subarray(0, 4).toString("hex") };
}

/** 客戶端資料夾 → aa/w（bundle 都在這裡） */
export function bundleDir(clientRoot) {
  return path.join(clientRoot, "Maplestory_Classic_Data", "StreamingAssets", "aa", "w");
}

export function scanBundles(dir) {
  const rows = [];
  for (const name of fs.readdirSync(dir).filter(file => file.endsWith(".bundle")).sort()) {
    const fd = fs.openSync(path.join(dir, name), "r");
    const head = Buffer.alloc(12);
    const read = fs.readSync(fd, head, 0, 12, 0);
    fs.closeSync(fd);
    rows.push({ name, ...bundleKind(head.subarray(0, read)) });
  }
  return rows;
}

/** catalog 檔名帶客戶端版本：json_catalog_3.0.1.bin → 3.0.1 */
export function clientVersion(dir) {
  const hit = fs.readdirSync(dir).map(name => /^json_catalog_(.+)\.bin$/.exec(name)?.[1]).find(Boolean);
  return hit ?? null;
}

function main() {
  const root = process.argv[2] ?? path.join(os.homedir(), "Games", "MapleStoryClassic");
  const dir = bundleDir(root);
  if (!fs.existsSync(dir)) {
    console.error(`找不到 ${dir}\n用法：npm run client:check -- "<客戶端資料夾>"`);
    process.exit(2);
  }
  const rows = scanBundles(dir);
  const count = kind => rows.filter(row => row.kind === kind).length;
  const json = rows.filter(row => row.name.startsWith("json_"));
  console.log(`客戶端版本（catalog 檔名）：${clientVersion(dir) ?? "查不到"}`);
  console.log(`bundle ${rows.length} 個：UnityFS ${count("unityfs")}、檔頭被加密 ${count("wrapped")}、不認得 ${count("unknown")}`);
  console.log(`遊戲資料（json_*.bundle）${json.length} 個：UnityFS ${json.filter(row => row.kind === "unityfs").length} 個`);
  if (json.length && json.every(row => row.kind === "unityfs")) {
    console.log("抽得出來：照 README「客戶端技能數值」用 decomp.mjs → wzjs.mjs。");
    return;
  }
  const sample = rows.find(row => row.kind === "wrapped");
  if (sample) {
    console.log(`抽不出來：檔頭不是 UnityFS。例 ${sample.name}：開頭 a4 ac ef 29，原本的前 ${sample.plain} 個位元組被加密成 ${sample.cipher} 個。`);
    console.log("這是遊戲方加的保護，scripts/client 的工具不解密、也不繞過；現況跟還缺什麼寫在 README「客戶端抽檔現況」。");
  }
  process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
