import { type RouteConfig, index, layout, prefix, route } from "@react-router/dev/routes";

export default [
    route("robots.txt", "./routes/robots.txt.ts"),
    route("sitemap.xml", "./routes/sitemap.xml.ts"),
    layout("./layouts/AppLayout.tsx", [
        index("routes/home.tsx"),
        route("search", "./pages/search.tsx"),
        route("discover", "./pages/discover.tsx"),
        ...prefix("movie/:movie_id/:movie_title", [
            index("./pages/movie-detail.tsx"),
            route("cast", "./pages/movie-credits.tsx")
        ]),
        ...prefix("tv/:tv_id/:tv_title", [
            index("./pages/tv-detail.tsx"),
            route("cast", "./pages/movie-credits.tsx", { id: "tv-credits" })
        ]),
        ...prefix("person/:person_id", [
            index("./pages/cast-detail.tsx"),
            route("more-movie", "./pages/movie-per-cast.tsx")
        ])
    ]),
] satisfies RouteConfig;
