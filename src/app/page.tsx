import { RouteHome } from "@/components/route/RouteHome";
import { staticArticleEntries, staticEventLinks } from "@/lib/static-data";

export default function HomePage() {
  return <RouteHome articles={staticArticleEntries()} events={staticEventLinks()} builtAt={Date.now()} />;
}
