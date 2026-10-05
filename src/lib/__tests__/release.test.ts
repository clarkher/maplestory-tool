import { describe, expect, it } from "vitest";
import meta from "../../../public/data/meta.json";
import { LEVEL_CAP, advancementLabel, formatRegions, openScope } from "../release";
import { bandsFor } from "../route-planner";

describe("開放範圍的文字", () => {
  it("轉職階段用中文數字", () => {
    expect(advancementLabel(1)).toBe("一轉");
    expect(advancementLabel(2)).toBe("二轉");
    expect(advancementLabel(3)).toBe("三轉");
  });

  it("地區清單最後一個用「與」接", () => {
    expect(formatRegions(["楓之島", "維多利亞島"])).toBe("楓之島與維多利亞島");
    expect(formatRegions(["楓之島", "維多利亞島", "天空之城", "冰原雪域", "廢礦區"])).toBe("楓之島、維多利亞島、天空之城、冰原雪域與廢礦區");
    expect(formatRegions(["楓之島"])).toBe("楓之島");
    expect(formatRegions([])).toBe("");
  });

  it("等級上限跟著資料檔走，不另外寫死", () => {
    expect(LEVEL_CAP).toBe(meta.release.levelCap);
  });

  it("一句話講完開放範圍", () => {
    expect(openScope({ levelCap: 100, maxAdvancementOrder: 2, regions: ["楓之島", "維多利亞島"] }))
      .toBe("Lv.100、二轉、楓之島與維多利亞島");
  });

  it("路線最後一段到等級上限", () => {
    expect(bandsFor(100).at(-1)?.to).toBe(LEVEL_CAP);
  });
});
