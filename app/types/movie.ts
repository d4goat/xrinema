interface Company {
    id: number
    logo_path: string | null
    name: string
    origin_country: string
}

interface Movie {
    id: number;
    adult: boolean;
    backdrop_path: string | null;
    genre_ids: number[];
    original_language: string;
    original_title: string;
    overview: string;
    popularity: number;
    poster_path: string | null;
    release_date: string;
    title: string;
    video: boolean
    vote_average: number;
    vote_count: number;
    runtime?: number | null;
}

interface BelongsToCollection {
    id: number;
    name: string;
    poster_path: string | null;
    backdrop_path: string | null;
}

interface MovieDetail extends Movie {
    genres?: { id: number, name: string }[];
    runtime: number;
    budget: number | string;
    homepage: string | null;
    imdb_id: number | string;
    origin_country: string[]
    production_companies: Company[];
    production_countries: { iso_3166_1: string, name: string }[];
    revenue: number | string;
    spoken_languages: { english_name: string, iso_639_1: string, name: string }[];
    status: string;
    tagline: string | null;
    belongs_to_collection?: BelongsToCollection | null;
}

interface PersonMovie extends Movie {
    character: string;
    credit_id: string;
    order: number
}

interface PersonTv extends PersonMovie {
    origin_country: string[];
    first_air_date: string;
    name: string;
    episode_count: number;
}

interface Video {
    id: string;
    iso_639_1: string;
    iso_3166_1: string;
    key: string;
    name: string;
    site: string;
    size: number;
    type: string;
}

interface VideoResponse {
    id: number;
    results: Video[];
}

interface Cast {
    adult: false,
    cast_id: number;
    character: string;
    credit_id: string;
    gender: number;
    id: number;
    known_for_department: string;
    job: string;
    name: string;
    order: number
    original_name: string;
    popularity: number;
    profile_path: string | null;
}



interface Credits {
    id: number;
    cast: Cast[];
    crew: Cast[];
}

interface Genre {
    id: number;
    name: string;
}

interface WatchProvider {
    provider_id: number;
    provider_name: string;
    logo_path: string | null;
    display_priority: number;
}

interface WatchProvidersRegion {
    link?: string;
    flatrate?: WatchProvider[];
    rent?: WatchProvider[];
    buy?: WatchProvider[];
}

interface WatchProvidersResponse {
    id: number;
    results: Record<string, WatchProvidersRegion>;
}

interface CollectionDetail {
    id: number;
    name: string;
    overview: string;
    poster_path: string | null;
    backdrop_path: string | null;
    parts: Movie[];
}

interface ImageAsset {
    file_path: string;
    aspect_ratio: number;
    width: number;
    height: number;
}

interface ImagesResponse {
    id: number;
    backdrops: ImageAsset[];
    posters: ImageAsset[];
}

interface TvSeasonSummary {
    id: number;
    name: string;
    overview: string;
    poster_path: string | null;
    season_number: number;
    episode_count: number;
    air_date: string | null;
}

interface TvEpisode {
    id: number;
    name: string;
    overview: string;
    episode_number: number;
    season_number: number;
    air_date: string | null;
    runtime: number | null;
    still_path: string | null;
    vote_average: number;
}

interface TvSeasonDetail {
    id: number;
    name: string;
    overview: string;
    season_number: number;
    poster_path: string | null;
    air_date: string | null;
    episodes: TvEpisode[];
}

interface TvDetail {
    id: number;
    name: string;
    original_name: string;
    overview: string;
    backdrop_path: string | null;
    poster_path: string | null;
    first_air_date: string;
    last_air_date: string | null;
    original_language: string;
    vote_average: number;
    vote_count: number;
    status: string;
    tagline: string | null;
    type: string;
    number_of_seasons: number;
    number_of_episodes: number;
    episode_run_time: number[];
    genres?: Genre[];
    networks?: { id: number; name: string; logo_path: string | null }[];
    created_by?: { id: number; name: string; profile_path: string | null }[];
    seasons?: TvSeasonSummary[];
}

interface MultiSearchItem {
    id: number;
    media_type: "movie" | "tv" | "person";
    title?: string;
    name?: string;
    overview?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
    profile_path?: string | null;
    release_date?: string;
    first_air_date?: string;
    vote_average?: number;
    known_for_department?: string;
    popularity?: number;
}

interface PaginatedResponse<T> {
    page: number;
    results: T[];
    total_pages: number;
    total_results: number;
}

interface DiscoverParams {
    page?: number;
    sortBy?: string;
    genre?: string;
    year?: string;
    keyword?: string;
}

export type {
    Movie,
    MovieDetail,
    Video,
    VideoResponse,
    Credits,
    Cast,
    PersonMovie,
    PersonTv,
    BelongsToCollection,
    Genre,
    WatchProvider,
    WatchProvidersRegion,
    WatchProvidersResponse,
    CollectionDetail,
    ImageAsset,
    ImagesResponse,
    TvSeasonSummary,
    TvEpisode,
    TvSeasonDetail,
    TvDetail,
    MultiSearchItem,
    PaginatedResponse,
    DiscoverParams,
}