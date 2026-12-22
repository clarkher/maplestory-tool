/** 成績存成圖：1080×1350 直式，手機開分享選單（可以存到相簿），電腦直接下載 */
import { loadImage } from "@/lib/arena/look";

export type CardText = { title: string; head: string; cells: Array<[string, string]>; shot: string | null };
const W = 1080, H = 1350;
const FONT = 'Inter, "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif';

/** 一行放不下就縮小字，不切掉 */
function line(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, weight: number, color: string, room: number): void {
  let at = size;
  do ctx.font = `${weight} ${at}px ${FONT}`; while (ctx.measureText(text).width > room && (at -= 2) > 20);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

async function paint({ title, head, cells, shot }: CardText): Promise<Blob> {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fbf7ef";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#a83a0c";
  ctx.fillRect(0, 0, W, 18);
  line(ctx, title, 60, 110, 36, 700, "#6b5a4c", W - 120);
  line(ctx, head, 60, 200, 76, 900, "#2a1b12", W - 120);
  if (shot) {
    const image = await loadImage(shot);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 60, 250, 960, 432);
  }
  cells.forEach(([name, value], i) => {
    const x = 60 + (i % 2) * 490, y = 790 + Math.floor(i / 2) * 150;
    line(ctx, name, x, y, 32, 700, "#6b5a4c", 450);
    line(ctx, value, x, y + 66, 60, 900, "#2a1b12", 450);
  });
  line(ctx, "換你打打看", 60, 1246, 34, 700, "#6b5a4c", 600);
  line(ctx, "maplehelper.tw/plan/arena", 60, 1298, 42, 900, "#a83a0c", W - 120);
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("畫不出來"))), "image/png"));
}

/** 回「存到哪了」；自己關掉分享選單回 null */
export async function saveCard(text: CardText): Promise<"share" | "download" | null> {
  const file = new File([await paint(text)], "練功場成績.png", { type: "image/png" });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "share";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return null;
      // 不給分享檔案就改下載
    }
  }
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "download";
}
