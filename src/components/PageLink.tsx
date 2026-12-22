import NextLink from "next/link";
import type { ComponentProps } from "react";
import { isHtmlOnlyPage } from "@/lib/html-only";

/** next/link 的替身：連到只留 html 的單獨頁（道具、任務、NPC）用一般連結整頁載入，其他照舊。會連到 /db 單獨頁的地方一律用這個 */
export default function PageLink({ href, prefetch, replace, scroll, ...rest }: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  if (isHtmlOnlyPage(href)) return <a href={href} {...(rest as ComponentProps<"a">)} />;
  return <NextLink href={href} prefetch={prefetch} replace={replace} scroll={scroll} {...rest} />;
}
