import type { Cast, Movie } from "./movie";

interface Person {
    adult: string;
    also_known_as: any[];
    biography: string;
    birthday: string;
    deathday: string | null;
    gender: number | null;
    homepage: string | null;
    id: number;
    imdb_id: string;
    known_for_department: string;
    name: string;
    place_of_birth: string | null;
    popularity: number;
    profile_path: string | null;
}

interface PersonCombined extends Movie {
    media_type?: 'movie' | 'tv';
    order: number;
    department?: string;
    departement?: string;
    job?: string;
    character?: string;
    first_air_date?: string;
    episode_count?: number;
    name: string;
}

interface CombinedCredits {
    cast: PersonCombined[];
    crew: PersonCombined[];
}

export type { Person, PersonCombined, CombinedCredits }