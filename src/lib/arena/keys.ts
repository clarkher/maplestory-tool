/** 練功場的鍵盤設置：記 KeyboardEvent.code（實體鍵位），切中文輸入法也一樣 */
import type { Input } from "./world";

export type Action = keyof Input;
export const ACTIONS: Array<{ key: Action; name: string }> = [
  { key: "left", name: "往左" }, { key: "right", name: "往右" }, { key: "jump", name: "跳" }, { key: "attack", name: "攻擊" }, { key: "attack2", name: "第二招" }, { key: "up", name: "往上爬繩子" }, { key: "down", name: "往下（按著再跳＝下平台）" },
];
/** 每個動作 [主要鍵, 第二組]；玩家改的是主要鍵 */
export type Keys = Record<Action, string[]>;
export const DEFAULT_KEYS: Keys = { left: ["ArrowLeft"], right: ["ArrowRight"], jump: ["AltLeft", "Space"], attack: ["ControlLeft", "KeyZ"], attack2: ["KeyX"], up: ["ArrowUp"], down: ["ArrowDown"] };
/** 第二招不用 Shift 當預設：Windows 連按 5 次會跳相黏鍵視窗 */
/** v3.24 才有的動作：以前存的按鍵裡沒有，補預設鍵；預設鍵被別的動作用走了就往後找一個沒人用的 */
const ADDED: Partial<Record<Action, string[]>> = { attack2: ["KeyX", "KeyC", "KeyV", "KeyB"], up: ["ArrowUp", "KeyE", "KeyR", "KeyT", "KeyY"] };
/** Mac 的 Ctrl＋方向鍵是系統的切桌面，網頁擋不掉：攻擊改成 Z 在前 */
export const defaultKeys = (mac = typeof navigator !== "undefined" && /Mac/.test(navigator.userAgent)): Keys => (mac ? { ...DEFAULT_KEYS, attack: ["KeyZ", "ControlLeft"] } : DEFAULT_KEYS);
const KEY = "ms-arena-keys";

/** 瀏覽器或系統要用的鍵不給設 */
export const isBlocked = (code: string) => !code || /^(Escape|Tab|F\d+|Meta.*|OS.*|ContextMenu|CapsLock|Unidentified)$/.test(code);

/** 換主要鍵；別的動作已經用這個鍵就對調（第二組的就從那邊拿掉）。swapped＝跟誰對調 */
export function rebind(keys: Keys, action: Action, code: string): { keys: Keys; swapped: Action | null } {
  const next = Object.fromEntries(Object.entries(keys).map(([key, codes]) => [key, [...codes]])) as Keys;
  const mine = next[action][0];
  let swapped: Action | null = null;
  for (const { key } of ACTIONS) {
    if (key === action) next[key] = [code, ...next[key].slice(1).filter(other => other !== code)];
    else if (next[key][0] === code) {
      next[key][0] = mine;
      swapped = key;
    } else next[key] = next[key].filter(other => other !== code);
  }
  return { keys: next, swapped };
}

export function parseKeys(raw: string | null): Keys {
  try {
    const value = JSON.parse(raw ?? "null");
    const used = new Set(ACTIONS.flatMap(({ key }) => (Array.isArray(value[key]) ? value[key] : [])));
    for (const [key, codes] of Object.entries(ADDED)) if (value[key] === undefined) {
      const code = codes.find(entry => !used.has(entry))!;
      value[key] = [code];
      used.add(code);
    }
    const seen = new Set<string>();
    for (const { key } of ACTIONS) {
      const codes = value[key];
      if (!Array.isArray(codes) || !codes.length || !codes.every(code => typeof code === "string" && !isBlocked(code) && !seen.has(code) && seen.add(code))) return DEFAULT_KEYS;
    }
    return Object.fromEntries(ACTIONS.map(({ key }) => [key, value[key]])) as Keys;
  } catch {
    return DEFAULT_KEYS;
  }
}
export function readKeys(): Keys {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseKeys(raw) : defaultKeys();
  } catch {
    return defaultKeys();
  }
}
export function saveKeys(keys: Keys): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(keys));
  } catch {
    // 不讓存就這次有效
  }
}
export const actionOf = (keys: Keys, code: string): Action | null => ACTIONS.find(({ key }) => keys[key].includes(code))?.key ?? null;

const NAMES: Record<string, string> = {
  ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Space: "空白鍵", AltLeft: "左 Alt", AltRight: "右 Alt", ControlLeft: "左 Ctrl", ControlRight: "右 Ctrl",
  ShiftLeft: "左 Shift", ShiftRight: "右 Shift", Enter: "Enter", Backspace: "Backspace", Insert: "Insert", Delete: "Delete", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown",
  Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=", Backquote: "`", Backslash: "\\",
};
export const keyLabel = (code: string) => NAMES[code] ?? code.replace(/^Key|^Digit/, "").replace(/^Numpad/, "九宮格 ");
