import axios from "axios";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type {
  CollectionDetail,
  Credits,
  DiscoverParams,
  Genre,
  ImagesResponse,
  Movie,
  MovieDetail,
  MultiSearchItem,
  PaginatedResponse,
  PersonMovie,
  PersonTv,
  TvDetail,
  TvSeasonDetail,
  Video,
  WatchProvidersResponse,
} from "~/types/movie";
import type { CombinedCredits, Person } from "~/types/person";

function resolveBackendBaseUrl(): string {
  if (import.meta.env.VITE_BACKEND_URL) {
    return import.meta.env.VITE_BACKEND_URL;
  }
  if (typeof window !== "undefined") {
    const { hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return "http://localhost:3001/api/tmdb";
    }
  }
  return import.meta.env.PROD ? "/api/tmdb" : "http://localhost:3001/api/tmdb";
}

const BACKEND_BASE_URL = resolveBackendBaseUrl();

type MediaKind = "movie" | "tv";

export function usePopularMovies(initialData?: Movie[]) {
  return useQuery({
    queryKey: ["popular-movies"],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/movies/popular`).then((res) => res.data.results as Movie[]),
    initialData,
  });
}

export function useMoviesDetail({
  id,
  initialData,
}: {
  id: number | string;
  initialData?: MovieDetail;
}) {
  return useQuery({
    queryKey: ["movie-detail", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/movies/${id}`).then((res) => res.data as MovieDetail),
    enabled: Boolean(id),
    initialData,
  });
}

export function useMovieKeywords({
  id,
  initialData,
}: {
  id: number | string;
  initialData?: { id: number; keywords: Array<{ id: number; name: string }> };
}) {
  return useQuery({
    queryKey: ["movie-keywords", id],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/movies/${id}/keywords`)
        .then((res) => res.data as { id: number; keywords: Array<{ id: number; name: string }> }),
    enabled: Boolean(id),
    initialData,
  });
}

export function useMoviesSimilar({ id, page }: { id: number | string; page: number }) {
  return useQuery({
    queryKey: [`movie-similar-${id}-${page}`],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/movies/${id}/similar`, { params: { page } })
        .then((res) => res.data as PaginatedResponse<MovieDetail>),
    placeholderData: keepPreviousData,
    enabled: Boolean(id),
  });
}

export function useMovieTrailer({ id }: { id: number | string }) {
  return useQuery({
    queryKey: ["movie-trailer", id],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/movies/${id}/trailer`)
        .then((res) => res.data.results as Video[]),
    enabled: Boolean(id),
  });
}

export function useMovieCredits({
  id,
  initialData,
}: {
  id: number | string;
  initialData?: Credits;
}) {
  return useQuery({
    queryKey: ["movie-credits", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/movies/${id}/credits`).then((res) => res.data as Credits),
    enabled: Boolean(id),
    initialData,
  });
}

export function useMoviesTopRated(initialData?: Movie[]) {
  return useQuery({
    queryKey: ["top-rated-movies"],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/movies/top_rated`).then((res) => res.data.results as Movie[]),
    initialData,
  });
}

export function useUpcomingMovie(initialData?: Movie[]) {
  return useQuery({
    queryKey: ["upcoming-movies"],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/movies/upcoming`).then((res) => res.data.results as Movie[]),
    initialData,
  });
}

export function useSearchMovies(query: string) {
  return useQuery({
    queryKey: ["search-movies", query],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/search/movies`, { params: { query } })
        .then((res) => res.data.results as Movie[]),
    enabled: Boolean(query),
  });
}

export function useMultiSearch(query: string, page = 1) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ["search-multi", trimmed, page],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/search/multi`, { params: { query: trimmed, page } })
        .then((res) => res.data as PaginatedResponse<MultiSearchItem>),
    placeholderData: keepPreviousData,
    enabled: trimmed.length > 0,
  });
}

export function useGenres(media: MediaKind) {
  return useQuery({
    queryKey: ["genres", media],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/genres/${media}`)
        .then((res) => (res.data.genres ?? []) as Genre[]),
    staleTime: 30 * 60 * 1000,
  });
}

export function useDiscoverMedia(media: MediaKind, params: DiscoverParams) {
  return useQuery({
    queryKey: ["discover", media, params],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/discover/${media}`, {
          params: {
            page: params.page || 1,
            sort_by: params.sortBy || "popularity.desc",
            with_genres: params.genre || undefined,
            with_keywords: params.keyword || undefined,
            year: params.year || undefined,
          },
        })
        .then((res) => res.data as PaginatedResponse<Movie & { name?: string; first_air_date?: string }>),
    placeholderData: keepPreviousData,
  });
}

export function useWatchProviders(media: MediaKind, id: number | string) {
  const path = media === "movie" ? "movies" : "tv";
  return useQuery({
    queryKey: ["watch-providers", media, id],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/${path}/${id}/watch-providers`)
        .then((res) => res.data as WatchProvidersResponse),
    enabled: Boolean(id),
  });
}

export function useMediaImages(media: MediaKind, id: number | string) {
  const path = media === "movie" ? "movies" : "tv";
  return useQuery({
    queryKey: ["media-images", media, id],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/${path}/${id}/images`)
        .then((res) => res.data as ImagesResponse),
    enabled: Boolean(id),
  });
}

export function useMediaRecommendations(media: MediaKind, id: number | string, page = 1) {
  const path = media === "movie" ? "movies" : "tv";
  return useQuery({
    queryKey: ["media-recommendations", media, id, page],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/${path}/${id}/recommendations`, { params: { page } })
        .then((res) => res.data as PaginatedResponse<Movie & { name?: string; first_air_date?: string }>),
    placeholderData: keepPreviousData,
    enabled: Boolean(id),
  });
}

export function useCollection(id: number | string | null | undefined) {
  return useQuery({
    queryKey: ["collection", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/collection/${id}`).then((res) => res.data as CollectionDetail),
    enabled: Boolean(id),
  });
}

export function useTvDetail({
  id,
  initialData,
}: {
  id: number | string;
  initialData?: TvDetail;
}) {
  return useQuery({
    queryKey: ["tv-detail", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/tv/${id}`).then((res) => res.data as TvDetail),
    enabled: Boolean(id),
    initialData,
  });
}

export function useTvCredits({
  id,
  initialData,
}: {
  id: number | string;
  initialData?: Credits;
}) {
  return useQuery({
    queryKey: ["tv-credits", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/tv/${id}/credits`).then((res) => res.data as Credits),
    enabled: Boolean(id),
    initialData,
  });
}

export function useTvKeywords({ id }: { id: number | string }) {
  return useQuery({
    queryKey: ["tv-keywords", id],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/tv/${id}/keywords`)
        .then((res) => ({
          id: res.data.id as number,
          keywords: (res.data.results ?? []) as Array<{ id: number; name: string }>,
        })),
    enabled: Boolean(id),
  });
}

export function useTvVideos({ id }: { id: number | string }) {
  return useQuery({
    queryKey: ["tv-videos", id],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/tv/${id}/videos`)
        .then((res) => res.data.results as Video[]),
    enabled: Boolean(id),
  });
}

export function useTvSimilar({ id, page }: { id: number | string; page: number }) {
  return useQuery({
    queryKey: ["tv-similar", id, page],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/tv/${id}/similar`, { params: { page } })
        .then((res) => res.data as PaginatedResponse<Movie & { name?: string; first_air_date?: string }>),
    placeholderData: keepPreviousData,
    enabled: Boolean(id),
  });
}

export function useTvSeason({ id, seasonNumber }: { id: number | string; seasonNumber: number | null }) {
  return useQuery({
    queryKey: ["tv-season", id, seasonNumber],
    queryFn: async () =>
      axios
        .get(`${BACKEND_BASE_URL}/tv/${id}/season/${seasonNumber}`)
        .then((res) => res.data as TvSeasonDetail),
    enabled: Boolean(id) && seasonNumber !== null,
  });
}

export function usePersonDetail({
  id,
  initialData,
}: {
  id: number | string;
  initialData?: Person;
}) {
  return useQuery({
    queryKey: ["person-detail", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/person/${id}`).then((res) => res.data as Person),
    enabled: Boolean(id),
    initialData,
  });
}

export function usePersonMovie({ id }: { id: number | string }) {
  return useQuery({
    queryKey: ["person-movie", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/person/${id}/movie-credits`).then((res) => res.data as PersonMovie),
    enabled: Boolean(id),
  });
}

export function usePersonTv({ id }: { id: number | string }) {
  return useQuery({
    queryKey: ["person-tv", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/person/${id}/tv-credits`).then((res) => res.data as PersonTv),
    enabled: Boolean(id),
  });
}

export function usePersonCombinedCredits({ id }: { id: number | string }) {
  return useQuery({
    queryKey: ["person-combined", id],
    queryFn: async () =>
      axios.get(`${BACKEND_BASE_URL}/person/${id}/combined-credits`).then((res) => res.data as CombinedCredits),
    enabled: Boolean(id),
  });
}

export const IMAGE_URL = "https://image.tmdb.org/t/p";
