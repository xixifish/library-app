"use server";

const TMDB_API = "https://api.themoviedb.org/3";

export type TmdbMatch = {
  releaseDate: string | null;
  posterPath: string | null;
  seasonAirDate: string | null;
  seasonPosterPath: string | null;
};

// One GET request to TMDB.
async function tmdbGet(path: string) {
  const response = await fetch(`${TMDB_API}${path}`, {
    headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}` },
  });
  if (!response.ok) {
    throw new Error(`TMDB ${path} failed: ${response.status}`);
  }
  return response.json();
}

// The data for one film, show, or show season, by TMDB id
export async function getTmdbMatch(
  type: "movie" | "tv",
  tmdbId: number,
  season: number | null,
): Promise<TmdbMatch> {
  const data = await tmdbGet(`/${type}/${tmdbId}`);

  let seasonAirDate = null;
  let seasonPosterPath = null;
  if (season !== null) {
    const found = data.seasons?.find(
      (s: { season_number: number }) => s.season_number === season,
    );
    if (!found) throw new Error(`TMDB ${tmdbId} has no season ${season}`);
    seasonAirDate = found.air_date ?? null;
    seasonPosterPath = found.poster_path ?? null;
  }

  return {
    releaseDate: data.release_date ?? data.first_air_date ?? null,
    posterPath: data.poster_path ?? null,
    seasonAirDate,
    seasonPosterPath,
  };
}
