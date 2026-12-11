"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { saveCover } from "./covers";
import { getTmdbMatch } from "./tmdb";
import { redirect } from "next/navigation";

// Hide or unhide the item
export async function setHidden(id: string, hidden: boolean) {
  await db.execute({
    sql: `
            UPDATE items
            SET hidden = ?,
                updated_at = strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')
            WHERE id = ?
        `,
    args: [hidden ? 1 : 0, id],
  });
  revalidatePath("/", "layout");
}

export async function setCover(id: string, formData: FormData) {
  const file = formData.get("cover");
  // No file chosen: the browser still sends an empty File
  if (!(file instanceof File) || file.size === 0) return;

  const url = await saveCover(id, file);

  await db.execute({
    sql: `
      UPDATE book_details
      SET cover_url = ?, cover_source = 'upload'
      WHERE item_id = ?
    `,
    args: [url, id],
  });
  await db.execute({
    sql: `
      UPDATE items
      SET updated_at = strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')
      WHERE id = ?
    `,
    args: [id],
  });
  revalidatePath("/", "layout");
}

// Match a film or TV item to TMDB by id: fetch its data and save it
export async function setTmdbMatch(id: string, formData: FormData) {
  const type = formData.get("type");
  const tmdbId = Number(formData.get("tmdbId"));
  const seasonText = String(formData.get("season") ?? "").trim();

  if (type !== "movie" && type !== "tv") throw new Error("Choose film or TV");
  if (!Number.isInteger(tmdbId) || tmdbId < 1) throw new Error("Bad TMDB id");
  // Films have no seasons; an empty box means the whole show
  const season = type === "tv" && seasonText !== "" ? Number(seasonText) : null;

  const match = await getTmdbMatch(type, tmdbId, season);

  // Creates the row, or overwrites it if the item already had a match
  await db.execute({
    sql: `
      INSERT OR REPLACE INTO tmdb_details (item_id, tmdb_id, season_number,
        release_date, poster_path, season_air_date, season_poster_path, fetched_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%d', 'now', 'localtime'))
    `,
    args: [
      id,
      tmdbId,
      season,
      match.releaseDate,
      match.posterPath,
      match.seasonAirDate,
      match.seasonPosterPath,
    ],
  });

  // TMDB says "movie", the database says "film"
  const category = type === "movie" ? "film" : "tv";
  await db.execute({
    sql: `
      UPDATE items
      SET category = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')
      WHERE id = ?
    `,
    args: [category, id],
  });

  revalidatePath("/", "layout");
  // The category may have changed (film → tv), and with it the URL
  redirect(`/${category}/${id}`);
}
