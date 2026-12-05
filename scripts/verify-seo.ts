import {
  buildMovieJsonLd,
  buildPersonJsonLd,
  buildSeoMeta,
  buildTvJsonLd,
  truncateMetaDescription,
} from "../app/lib/seo";
import type { MovieDetail, TvDetail } from "../app/types/movie";
import type { Person } from "../app/types/person";

const BASE_URL = process.env.BASE_URL || "http://localhost:4173";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function runUnitChecks() {
  const long = "word ".repeat(50).trim();
  const truncated = truncateMetaDescription(long);
  assert(truncated.length <= 158 && truncated.endsWith("..."), "meta description truncation failed");

  const meta = buildSeoMeta({
    title: "Iron Man | XRINEMA",
    description: "Genius billionaire playboy.",
    canonicalUrl: "https://xrinema.vercel.app/movie/1726/Iron%20Man",
    imageUrl: "https://image.tmdb.org/t/p/w1280/cyecB7godJ6kNHGONFjUyVN9OX5.jpg",
    type: "video.movie",
    jsonLd: buildMovieJsonLd(
      {
        id: 1726,
        title: "Iron Man",
        overview: "After being held captive in an Afghan cave...",
        release_date: "2008-04-30",
        vote_average: 7.64,
        vote_count: 26000,
        backdrop_path: "/cyecB7godJ6kNHGONFjUyVN9OX5.jpg",
        poster_path: "/78lPtwv72eTNqFW9COBYI0dWDJa.jpg",
        genres: [{ id: 28, name: "Action" }],
      } as MovieDetail,
      undefined,
      "https://xrinema.vercel.app/movie/1726/Iron%20Man"
    ),
  });
  assert(
    meta.some((m) => "rel" in m && m.rel === "canonical"),
    "canonical descriptor missing"
  );
  assert(
    meta.some((m) => "script:ld+json" in m),
    "JSON-LD descriptor missing"
  );

  const tvSchema = buildTvJsonLd(
    {
      id: 1399,
      name: "Game of Thrones",
      overview: "Seven noble families fight.",
      first_air_date: "2011-04-17",
      number_of_seasons: 8,
      number_of_episodes: 73,
      vote_average: 8.4,
      vote_count: 23000,
    } as TvDetail,
    undefined,
    "https://xrinema.vercel.app/tv/1399/Game%20of%20Thrones"
  );
  assert(tvSchema["@type"] === "TVSeries", "TV schema type mismatch");

  const personSchema = buildPersonJsonLd(
    {
      id: 3896,
      name: "Liam Neeson",
      biography: "Irish actor.",
      known_for_department: "Acting",
    } as Person,
    "https://xrinema.vercel.app/person/3896"
  );
  assert(personSchema["@type"] === "Person", "Person schema type mismatch");
  console.log("[unit] SEO builders passed");
}

async function fetchText(path: string): Promise<{ status: number; contentType: string; text: string }> {
  const res = await fetch(`${BASE_URL}${path}`);
  return {
    status: res.status,
    contentType: res.headers.get("content-type") || "",
    text: await res.text(),
  };
}

async function runHttpChecks() {
  const robots = await fetchText("/robots.txt");
  assert(robots.status === 200, `/robots.txt status ${robots.status}`);
  assert(robots.contentType.includes("text/plain"), `robots content-type ${robots.contentType}`);
  assert(robots.text.includes("Disallow: /search"), "robots.txt must disallow /search");
  assert(robots.text.includes(`Sitemap: ${BASE_URL}/sitemap.xml`), "robots.txt missing Sitemap");

  const sitemap = await fetchText("/sitemap.xml");
  assert(sitemap.status === 200, `/sitemap.xml status ${sitemap.status}`);
  assert(sitemap.contentType.includes("xml"), `sitemap content-type ${sitemap.contentType}`);
  assert(sitemap.text.includes("<urlset") && sitemap.text.includes("/movie/"), "sitemap missing movie URLs");

  const home = await fetchText("/");
  assert(home.status === 200, `home status ${home.status}`);
  assert(home.text.includes('rel="canonical"'), "home missing canonical link");
  assert(home.text.includes('"@type":"WebSite"'), "home missing WebSite JSON-LD");
  assert(home.text.includes('property="og:image"'), "home missing og:image");

  const movie = await fetchText("/movie/1726/Iron%20Man");
  assert(movie.status === 200, `movie status ${movie.status}`);
  assert(movie.text.includes("Iron Man (2008) | XRINEMA"), "movie title missing year");
  assert(movie.text.includes('"@type":"Movie"'), "movie JSON-LD missing");
  assert(movie.text.includes("Stark"), "movie SSR HTML should include real synopsis/body text");

  const tv = await fetchText("/tv/1399/Game%20of%20Thrones");
  assert(tv.status === 200, `tv status ${tv.status}`);
  assert(tv.text.includes("Game of Thrones (2011) | XRINEMA"), "tv title missing year");
  assert(tv.text.includes('"@type":"TVSeries"'), "tv JSON-LD missing");
  assert(tv.text.includes("Westeros") || tv.text.includes("Seven noble"), "tv SSR HTML missing real premise");

  const person = await fetchText("/person/3896?name=Liam%20Neeson");
  assert(person.status === 200, `person status ${person.status}`);
  assert(person.text.includes(`href="${BASE_URL}/person/3896"`), "person canonical should strip ?name query");
  assert(person.text.includes('"@type":"Person"'), "person JSON-LD missing");
  assert(person.text.includes("Ballymena"), "person SSR HTML missing real bio text");

  const search = await fetchText("/search?q=matrix");
  assert(search.status === 200, `search status ${search.status}`);
  assert(search.text.includes('content="noindex, follow"'), "search route must output noindex");

  console.log("[ssr] robots.txt, sitemap.xml, canonical, OG, JSON-LD & hydrated SSR HTML passed");
}

async function main() {
  runUnitChecks();
  await runHttpChecks();
  console.log("ALL SEO CHECKS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
