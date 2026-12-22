/**
 * 全站 icon 一律用這裡的 inline SVG。
 * 不使用 emoji：emoji 在不同系統長得不一樣，而且會讓介面看起來像隨手拼貼。
 */

type IconProps = { className?: string; size?: number };

function base({ className, size = 20 }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };
}

/** 楓葉，全站的品牌記號 */
export function MapleLeaf({ className, size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 2.2 13.5 6l3.1-1.3-.8 3.3 3.5.3-2.3 2.4 3 1.8-3.3 1.2 1.6 3-3.4-.6.2 3.4-2.6-2-1.6 3.3-1.6-3.3-2.6 2 .2-3.4-3.4.6 1.6-3L2.9 14l3-1.8-2.3-2.4 3.5-.3-.8-3.3L9.4 7.5 12 2.2Z" />
    </svg>
  );
}

export function ScrollIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M7 4h10a2 2 0 0 1 2 2v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2Z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </svg>
  );
}

export function SwordIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M18.5 3.5 20 5l-8.5 8.5-1.5-1.5L18.5 3.5Z" />
      <path d="m10 12-6.5 6.5L5 20l6.5-6.5" />
      <path d="m13 15 3 3M6 9l3 3" />
    </svg>
  );
}

export function ChestIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3 9a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z" />
      <path d="M3 12h18" />
      <path d="M10.5 12v2.5h3V12" />
    </svg>
  );
}

export function RouteIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <path d="M8.5 18h5a3.5 3.5 0 0 0 0-7h-3a3.5 3.5 0 0 1 0-7H15" />
    </svg>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 21s-6.5-5.4-6.5-10a6.5 6.5 0 1 1 13 0c0 4.6-6.5 10-6.5 10Z" />
      <circle cx="12" cy="11" r="2.3" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
    </svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

export function ChevronRight(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m9 5 7 7-7 7" />
    </svg>
  );
}

export function ChevronDown(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m5 9 7 7 7-7" />
    </svg>
  );
}

export function BoatIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3 17c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0" />
      <path d="M5 14 6.5 9h11L19 14" />
      <path d="M12 9V4l4 2-4 2" />
    </svg>
  );
}

export function AlertIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 4.5 21 19H3l9-14.5Z" />
      <path d="M12 10v4M12 16.5v.5" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

/** 鎖頭：open＝開著（沒鎖）、關著是實心 */
export function LockIcon({ open = false, ...props }: IconProps & { open?: boolean }) {
  return (
    <svg {...base(props)} strokeWidth={2.2}>
      <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.2" fill={open ? "none" : "currentColor"} />
      <path d={open ? "M7.8 10.5V7.2a4.2 4.2 0 0 1 8.1-1.5" : "M7.8 10.5V7.2a4.2 4.2 0 0 1 8.4 0v3.3"} />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

/** 聲音開（有音波）、關（打叉） */
export function SoundIcon({ on, ...props }: IconProps & { on: boolean }) {
  return (
    <svg {...base(props)}>
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />
      <path d={on ? "M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" : "m16 9.5 5 5M21 9.5l-5 5"} />
    </svg>
  );
}

export function DatabaseIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <ellipse cx="12" cy="6" rx="7.5" ry="3" />
      <path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6" />
      <path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3" />
    </svg>
  );
}
