import express from 'express';
import axios from 'axios';
import { verifyApiKey } from '../middleware/auth';

const router = express.Router();

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

if (!TMDB_API_KEY) {
  console.error('WARNING: TMDB_API_KEY is not set in environment variables!');
  console.error('Please set TMDB_API_KEY in your .env file');
}

const TTL_LIST = 5 * 60_000;
const TTL_DETAIL = 15 * 60_000;
const TTL_SEARCH = 2 * 60_000;
const CACHE_MAX = 400;

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const tmdbCache = new Map<string, CacheEntry>();

function readCache(key: string): unknown | undefined {
  const hit = tmdbCache.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    tmdbCache.delete(key);
    return undefined;
  }
  return hit.data;
}

function writeCache(key: string, data: unknown, ttlMs: number): void {
  if (tmdbCache.size >= CACHE_MAX) {
    const oldest = tmdbCache.keys().next().value;
    if (oldest !== undefined) tmdbCache.delete(oldest);
  }
  tmdbCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function stableCacheKey(path: string, params: Record<string, unknown>): string {
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  return `${path}?${JSON.stringify(entries)}`;
}

async function tmdbGet(
  res: express.Response,
  tmdbPath: string,
  params: Record<string, unknown> = {},
  ttlMs: number = TTL_DETAIL
): Promise<void> {
  if (!TMDB_API_KEY) {
    res.status(500).json({ error: 'Server configuration error: TMDB_API_KEY not set' });
    return;
  }

  const key = stableCacheKey(tmdbPath, params);
  const cached = readCache(key);
  if (cached !== undefined) {
    res.json(cached);
    return;
  }

  try {
    const response = await axios.get(`${TMDB_BASE_URL}${tmdbPath}`, {
      params: { api_key: TMDB_API_KEY, ...params },
    });
    writeCache(key, response.data, ttlMs);
    res.json(response.data);
  } catch (error: any) {
    console.error(`Error fetching ${tmdbPath}:`, error.message);
    res.status(error.response?.status || 500).json({
      error: error.response?.data || `Error fetching ${tmdbPath}`,
    });
  }
}

function parseMediaType(raw: string): 'movie' | 'tv' | null {
  if (raw === 'movie' || raw === 'movies') return 'movie';
  if (raw === 'tv') return 'tv';
  return null;
}

// Lists: Movies
router.get('/movies/popular', verifyApiKey, (req, res) =>
  tmdbGet(res, '/movie/popular', { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

router.get('/movies/top_rated', verifyApiKey, (req, res) =>
  tmdbGet(res, '/movie/top_rated', { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

router.get('/movies/upcoming', verifyApiKey, (req, res) =>
  tmdbGet(res, '/movie/upcoming', { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

// Movie details & sub-resources
router.get('/movies/:id', verifyApiKey, (req, res) =>
  tmdbGet(res, `/movie/${req.params.id}`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/movies/:id/keywords', verifyApiKey, (req, res) =>
  tmdbGet(res, `/movie/${req.params.id}/keywords`, {}, TTL_DETAIL)
);

router.get('/movies/:id/similar', verifyApiKey, (req, res) =>
  tmdbGet(res, `/movie/${req.params.id}/similar`, { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

router.get('/movies/:id/recommendations', verifyApiKey, (req, res) =>
  tmdbGet(res, `/movie/${req.params.id}/recommendations`, { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

router.get('/movies/:id/trailer', verifyApiKey, (req, res) =>
  tmdbGet(res, `/movie/${req.params.id}/videos`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/movies/:id/credits', verifyApiKey, (req, res) =>
  tmdbGet(res, `/movie/${req.params.id}/credits`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/movies/:id/watch-providers', verifyApiKey, (req, res) =>
  tmdbGet(res, `/movie/${req.params.id}/watch/providers`, {}, TTL_DETAIL)
);

router.get('/movies/:id/images', verifyApiKey, (req, res) =>
  tmdbGet(res, `/movie/${req.params.id}/images`, { include_image_language: 'en,null' }, TTL_DETAIL)
);

// Collection details
router.get('/collection/:id', verifyApiKey, (req, res) =>
  tmdbGet(res, `/collection/${req.params.id}`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

// Lists: TV Shows
router.get('/tv/popular', verifyApiKey, (req, res) =>
  tmdbGet(res, '/tv/popular', { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

router.get('/tv/top_rated', verifyApiKey, (req, res) =>
  tmdbGet(res, '/tv/top_rated', { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

router.get('/tv/on_the_air', verifyApiKey, (req, res) =>
  tmdbGet(res, '/tv/on_the_air', { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

// TV details & sub-resources
router.get('/tv/:id', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/tv/:id/credits', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}/credits`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/tv/:id/keywords', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}/keywords`, {}, TTL_DETAIL)
);

router.get('/tv/:id/videos', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}/videos`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/tv/:id/similar', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}/similar`, { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

router.get('/tv/:id/recommendations', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}/recommendations`, { language: req.query.language || 'en-US', page: req.query.page || 1 }, TTL_LIST)
);

router.get('/tv/:id/watch-providers', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}/watch/providers`, {}, TTL_DETAIL)
);

router.get('/tv/:id/images', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}/images`, { include_image_language: 'en,null' }, TTL_DETAIL)
);

router.get('/tv/:id/season/:season_number', verifyApiKey, (req, res) =>
  tmdbGet(res, `/tv/${req.params.id}/season/${req.params.season_number}`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

// Search (movies legacy + multi-search)
router.get('/search/movies', verifyApiKey, (req, res) =>
  tmdbGet(
    res,
    '/search/movie',
    { query: req.query.query, language: req.query.language || 'en-US', page: req.query.page || 1 },
    TTL_SEARCH
  )
);

router.get('/search/multi', verifyApiKey, (req, res) =>
  tmdbGet(
    res,
    '/search/multi',
    { query: req.query.query, language: req.query.language || 'en-US', page: req.query.page || 1, include_adult: false },
    TTL_SEARCH
  )
);

// Discover & Genres
router.get('/genres/:media', verifyApiKey, (req, res) => {
  const media = parseMediaType(req.params.media);
  if (!media) {
    res.status(400).json({ error: 'Invalid media type' });
    return;
  }
  tmdbGet(res, `/genre/${media}/list`, { language: req.query.language || 'en-US' }, TTL_DETAIL);
});

router.get('/discover/:media', verifyApiKey, (req, res) => {
  const media = parseMediaType(req.params.media);
  if (!media) {
    res.status(400).json({ error: 'Invalid media type' });
    return;
  }

  const params: Record<string, unknown> = {
    language: req.query.language || 'en-US',
    page: req.query.page || 1,
    sort_by: req.query.sort_by || 'popularity.desc',
    with_genres: req.query.with_genres,
    with_keywords: req.query.with_keywords,
    include_adult: false,
  };

  if (req.query.year) {
    if (media === 'movie') params.primary_release_year = req.query.year;
    else params.first_air_date_year = req.query.year;
  }
  if (req.query.vote_average_gte) {
    params['vote_average.gte'] = req.query.vote_average_gte;
  }
  if (req.query.with_watch_providers) {
    params.with_watch_providers = req.query.with_watch_providers;
    params.watch_region = req.query.watch_region || 'US';
  }

  tmdbGet(res, `/discover/${media}`, params, TTL_LIST);
});

// Person endpoints
router.get('/person/:id', verifyApiKey, (req, res) =>
  tmdbGet(res, `/person/${req.params.id}`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/person/:id/movie-credits', verifyApiKey, (req, res) =>
  tmdbGet(res, `/person/${req.params.id}/movie_credits`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/person/:id/tv-credits', verifyApiKey, (req, res) =>
  tmdbGet(res, `/person/${req.params.id}/tv_credits`, { language: req.query.language || 'en-US' }, TTL_DETAIL)
);

router.get('/person/:id/combined-credits', verifyApiKey, (req, res) =>
  tmdbGet(res, `/person/${req.params.id}/combined_credits`, {}, TTL_DETAIL)
);

export { router as tmdbRoutes };
