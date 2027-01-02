"use client";

import { useEffect, useState } from "react";

/**
 * 看時間換字的地方（活動到幾號、進行中還是結束）共用：第一格用建置時間，跟伺服器畫的一樣（不會對不起來），
 * 進來後換成看的人現在的時間。頁面是建置時產的，活動在兩次部署中間開始或結束，畫面也會自己換。
 */
export function useNowAfterMount(builtAt: number): number {
  const [now, setNow] = useState(builtAt);
  useEffect(() => setNow(Date.now()), []);
  return now;
}
