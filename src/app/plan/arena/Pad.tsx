"use client";

import { useRef, type PointerEvent } from "react";
import { ChevronRight } from "@/components/Icons";
import type { Input } from "@/lib/arena/world";

/** 手機的螢幕按鈕：左邊一塊管左右（手指滑過去就換邊），右邊跳、攻擊、下平台；兩手可以同時按。旁邊有繩子才出現「往上爬」、有設第二招才出現「第二招」 */
export function Pad({ onInput, alt, rope }: { onInput: (patch: Partial<Input>) => void; alt: boolean; rope: boolean }) {
  const zone = useRef<HTMLDivElement>(null);
  const steer = (event: PointerEvent) => {
    const box = zone.current!.getBoundingClientRect();
    const right = event.clientX > box.left + box.width / 2;
    onInput({ left: !right, right });
  };
  const hold = (down: Partial<Input>, up: Partial<Input>) => ({
    onPointerDown: (event: PointerEvent) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      onInput(down);
    },
    onPointerUp: () => onInput(up),
    onPointerCancel: () => onInput(up),
  });
  // 圓形：遊戲搖桿按鈕
  const round = "flex items-center justify-center rounded-full border-2 border-white/70 hud font-black active:brightness-150";
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex touch-none select-none items-end justify-between px-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:pointer-fine:hidden" onContextMenu={event => event.preventDefault()}>
      <div className="flex flex-col items-start">
      {/* 一直留著、只是看不見：爬到頂時手指還壓著，按鈕拿掉就收不到放開，角色會一直往上抓 */}
      <button type="button" className={`${round} ${rope ? "pointer-events-auto" : "invisible"} h-[52px] touch-none px-4 text-[15px]`} {...hold({ up: true }, { up: false })}>往上爬</button>
      <div
        ref={zone}
        role="group"
        aria-label="左右走"
        className="pointer-events-auto flex touch-none gap-2 py-3 pr-4"
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          steer(event);
        }}
        onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) steer(event);
        }}
        onPointerUp={() => onInput({ left: false, right: false })}
        onPointerCancel={() => onInput({ left: false, right: false })}
      >
        <span className={`${round} size-[62px]`}><ChevronRight size={28} className="rotate-180" /></span>
        <span className={`${round} size-[62px]`}><ChevronRight size={28} /></span>
      </div>
      </div>
      <div className="pointer-events-auto flex touch-none items-end gap-2.5">
        <div className="flex flex-col items-center gap-2.5">
          <button type="button" className={`${round} size-[46px] touch-none text-[12px]`} {...hold({ down: true, jump: true }, { down: false, jump: false })}>下去</button>
          <button type="button" className={`${round} size-[62px] touch-none text-[16px]`} {...hold({ jump: true }, { jump: false })}>跳</button>
        </div>
        <div className="flex flex-col items-center gap-2.5">
        {alt ? <button type="button" className={`${round} size-[62px] touch-none text-[13px]`} {...hold({ attack2: true }, { attack2: false })}>第二招</button> : null}
        {/* 圓形：遊戲搖桿按鈕 */}
        <button type="button" className="flex size-[84px] touch-none items-center justify-center rounded-full border-2 border-white/80 bg-[color:var(--maple)] text-[18px] font-black text-[color:var(--on-accent)] active:brightness-90" {...hold({ attack: true }, { attack: false })}>攻擊</button>
        </div>
      </div>
    </div>
  );
}
