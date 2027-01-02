/**
 * 對半縮圖（v3.37）：每 2×2 個像素平均成 1 個，縮幾次寬高就除以 2 幾次。
 *
 * 為什麼不用 sharp 內建的縮法：瀏覽器把大圖畫小的時候，是先用這種「對半平均」做出 1/2、1/4、1/8 的版本，再從最接近的那張微調到要的大小。
 * 我們預先存的小圖如果也是對半平均出來的，瀏覽器拿它去畫的結果就跟拿原圖去畫一樣；
 * 用 lanczos 之類比較銳利的縮法，30px 的楓葉放大看會比原本銳利一截（v3.37 實測），等於改了畫面。
 * 有透明的圖先乘上透明度再平均（瀏覽器也是），透明邊緣才不會滲出雜色。
 */
import sharp from "sharp";

/** input：檔案路徑或 Buffer；times：對半幾次。回傳 sharp 物件（raw，之後自己接 .webp()、.png()） */
export async function boxShrink(input, times) {
  const image = sharp(input).ensureAlpha();
  let { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  let { width, height } = info;
  if (width % 2 ** times || height % 2 ** times) throw new Error(`${width}×${height} 不能對半 ${times} 次`);
  for (let n = 0; n < times; n++) {
    const w = width / 2;
    const h = height / 2;
    const out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (const at of [(y * 2 * width + x * 2) * 4, (y * 2 * width + x * 2 + 1) * 4, ((y * 2 + 1) * width + x * 2) * 4, ((y * 2 + 1) * width + x * 2 + 1) * 4]) {
          const alpha = data[at + 3];
          r += data[at] * alpha;
          g += data[at + 1] * alpha;
          b += data[at + 2] * alpha;
          a += alpha;
        }
        const to = (y * w + x) * 4;
        if (a) {
          out[to] = Math.round(r / a);
          out[to + 1] = Math.round(g / a);
          out[to + 2] = Math.round(b / a);
        }
        out[to + 3] = Math.round(a / 4);
      }
    }
    data = out;
    width = w;
    height = h;
  }
  return sharp(data, { raw: { width, height, channels: 4 } });
}
