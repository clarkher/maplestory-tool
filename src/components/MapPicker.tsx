"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CloseIcon, SearchIcon } from "./Icons";
import { SearchClear, X_BUTTON, searchKeys } from "./SearchClear";
import { loadSearch } from "@/lib/data";
import { mapSearchMiss, searchMaps } from "@/lib/map-search";
import type { MapRecord, SearchRow } from "@/lib/types";

/** 地圖搜尋。整份索引一次載完在前端過濾就夠快（lib/map-search.ts）；打了字就一定有回應：載入中、找不到、讀取失敗都講。 */
export function MapPicker({
  label,
  value,
  maps,
  onSelect,
  placeholder = "輸入地圖名稱",
  linkMonster = false,
}: {
  label: string;
  value: number | null;
  maps: Record<string, MapRecord>;
  onSelect: (mapId: number) => void;
  placeholder?: string;
  /** 打的是怪物名時，給連結去看牠在哪張圖（地圖導航用；測速表單填到一半，不帶人離開） */
  linkMonster?: boolean;
}) {
  const [rows, setRows] = useState<SearchRow[] | "loading" | "failed">("loading");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadSearch().then(setRows).catch(() => setRows("failed"));
  }, []);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const matches = useMemo(() => (Array.isArray(rows) ? searchMaps(rows, query) : []), [rows, query]);
  const miss = useMemo(() => (Array.isArray(rows) ? mapSearchMiss(rows, query) : null), [rows, query]);

  const current = value !== null ? maps[String(value)] : null;
  const currentName = current?.zh || (value !== null ? "未開放地圖" : "");

  return (
    <div ref={boxRef} className="relative">
      <span className="mb-1.5 block text-sm font-bold">{label}</span>

      {value !== null && !open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setQuery("");
          }}
          className="tap-safe flex w-full items-center gap-2 rounded-xl border border-[color:var(--paper-edge)] bg-[color:var(--paper)] px-3.5 py-2.5 text-left transition-colors hover:border-[color:var(--maple)]"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{currentName}</span>
            {current?.st ? <span className="block truncate text-xs ink-faint">{current.st}</span> : null}
          </span>
          <span className="shrink-0 text-xs font-bold ink-faint">更改</span>
        </button>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-[color:var(--paper-edge)] bg-[color:var(--paper)] px-3 focus-within:border-[color:var(--maple)]">
          <SearchIcon size={17} className="shrink-0 text-[color:var(--ink-faint)]" />
          <input
            autoFocus={open}
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder={placeholder}
            className="tap-safe w-full bg-transparent py-2.5 outline-none"
            aria-label={label}
            {...searchKeys}
          />
          {/* 有字時「×」清掉字；沒字、又是在更改已選的地圖時，「×」是取消更改（同一個位置只放一顆） */}
          {query ? (
            <SearchClear onClear={() => setQuery("")} />
          ) : value !== null ? (
            <button type="button" onClick={() => setOpen(false)} className={X_BUTTON} aria-label="取消更改">
              <CloseIcon size={16} />
            </button>
          ) : null}
        </div>
      )}

      {open && matches.length > 0 ? (
        <ul className="absolute z-30 mt-1.5 max-h-72 w-full overflow-y-auto rounded-xl glass-solid p-1 shadow-[var(--float-shadow)]">
          {matches.map(row => (
            <li key={String(row[1])}>
              <button
                type="button"
                onClick={() => {
                  onSelect(Number(row[1]));
                  setQuery("");
                  setOpen(false);
                }}
                className="tap-safe flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-[color:var(--maple-wash)]"
              >
                <span className="font-bold">{row[2]}</span>
                {row[3] ? <span className="text-xs ink-faint">{row[3]}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : open && query.trim() ? (
        <div role="status" className="absolute z-30 mt-1.5 w-full rounded-xl glass-solid px-4 py-3 text-sm leading-relaxed shadow-[var(--float-shadow)]">
          {rows === "loading" ? (
            <p>載入地圖名稱…</p>
          ) : rows === "failed" ? (
            <p>地圖名稱讀取失敗，重新整理一次試試。</p>
          ) : miss?.monster ? (
            <>
              <p className="font-bold">沒有叫「{miss.keyword}」的地圖，{miss.monster.name}是怪物。</p>
              {linkMonster ? (
                <Link href={`/db/monsters?id=${miss.monster.id}`} className="tap-safe mt-1 inline-flex items-center font-bold text-[color:var(--sky)] underline underline-offset-4">
                  看{miss.monster.name}在哪張圖
                </Link>
              ) : (
                <p className="mt-1 ink-soft">這裡要填地圖的名字。</p>
              )}
            </>
          ) : miss ? (
            <>
              <p className="font-bold">沒有叫「{miss.keyword}」的地圖。</p>
              <p className="mt-1 ink-soft">少打幾個字試試，例如只打「螞蟻洞」。</p>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
