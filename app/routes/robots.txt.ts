import { getRequestOrigin } from "~/lib/tmdb.server";
import type { Route } from "./+types/robots.txt";

export function loader({ request }: Route.LoaderArgs) {
  const origin = getRequestOrigin(request);
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /search",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
