// scripts/client/check.mjs：看客戶端 bundle 是以前的 UnityFS 還是 3.0.1 起檔頭被加密的（v3.41）
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { bundleDir, bundleKind, clientVersion, scanBundles, WRAPPED_MAGIC } from "../../scripts/client/check.mjs";

/** 3.0.1 客戶端 json_430887…bundle 的前 12 個位元組（2027-01-02 實際讀到的）：a4 ac ef 29、1099、1104 */
const WRAPPED_HEAD = Buffer.from("a4acef294b04000050040000", "hex");

describe("bundleKind", () => {
  it("UnityFS 開頭的是以前的格式", () => {
    assert.deepEqual(bundleKind(Buffer.from("UnityFS\0\0\0\0\x08", "latin1")), { kind: "unityfs" });
  });

  it("a4 ac ef 29 開頭的是檔頭被加密的：帶原本幾個位元組、加密後幾個", () => {
    assert.deepEqual(bundleKind(WRAPPED_HEAD), { kind: "wrapped", plain: 1099, cipher: 1104 });
    const big = Buffer.concat([WRAPPED_MAGIC, Buffer.from("0010000010100000", "hex")]);
    assert.deepEqual(bundleKind(big), { kind: "wrapped", plain: 4096, cipher: 4112 });
  });

  it("兩種都不是、或檔案太短：unknown，帶開頭的位元組", () => {
    assert.deepEqual(bundleKind(Buffer.from("4289e30d02000000", "hex")), { kind: "unknown", magic: "4289e30d" });
    assert.equal(bundleKind(Buffer.alloc(0)).kind, "unknown");
    // 只有開頭 4 個位元組對、後面不夠長，不當成 wrapped
    assert.equal(bundleKind(WRAPPED_MAGIC).kind, "unknown");
  });
});

describe("scanBundles／clientVersion", () => {
  it("只看 .bundle，照檔名排；版本從 json_catalog_<版本>.bin 讀", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "client-check-"));
    try {
      const dir = bundleDir(root);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "json_b.bundle"), Buffer.concat([WRAPPED_HEAD, Buffer.alloc(32, 7)]));
      fs.writeFileSync(path.join(dir, "json_a.bundle"), Buffer.from("UnityFS\0\0\0\0\x08rest", "latin1"));
      fs.writeFileSync(path.join(dir, "json_catalog_3.0.1.bin"), "x");
      fs.writeFileSync(path.join(dir, "json_catalog_3.0.1.hash"), "x");
      assert.equal(dir, path.join(root, "Maplestory_Classic_Data", "StreamingAssets", "aa", "w"));
      assert.deepEqual(scanBundles(dir), [
        { name: "json_a.bundle", kind: "unityfs" },
        { name: "json_b.bundle", kind: "wrapped", plain: 1099, cipher: 1104 },
      ]);
      assert.equal(clientVersion(dir), "3.0.1");
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("沒有 catalog 檔就查不到版本", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "client-check-"));
    try {
      assert.equal(clientVersion(root), null);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
