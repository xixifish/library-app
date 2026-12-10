import { db } from "./db";

export type ListItem = {
  id: string;
  title: string;
  subtitle: string | null;
  year: string | null;
  markedAt: string;
  image: string | null;
};

const PAGE_SIZE = 20;
const TMDB_IMAGE = "https://image.tmdb.org/t/p/w185";

export async function getFilms(page: number): Promise<ListItem[]> {
  // 1. Work out how many rows to skip
  // page 1 -> 0, page 2 -> 20, page 3 -> 40
  const offset = (page - 1) * PAGE_SIZE;

  // 2. Run query 1 from sqlite3
  const result = await db.execute({
    sql: `
        SELECT i.id, i.title, substr(t.release_date, 1, 4) AS year,
               s.status, s.at AS marked_at, t.poster_path
        FROM items i
        LEFT JOIN tmdb_details t ON t.item_id = i.id
        JOIN status_history s ON s.id = (
            SELECT id FROM status_history
            WHERE item_id = i.id
            ORDER BY at DESC, id DESC
            LIMIT 1
        )
        WHERE i.category = 'film' AND i.hidden = 0
        ORDER BY s.at DESC, i.id
        LIMIT ? OFFSET ?
    `,
    args: [PAGE_SIZE, offset],
  });

  // 3. Turn each row into a listItem
  return result.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    subtitle: null,
    year: row.year ? String(row.year) : null,
    markedAt: String(row.marked_at),
    image: row.poster_path ? `${TMDB_IMAGE}${row.poster_path}` : null,
  }));
}

export async function getTv(page: number): Promise<ListItem[]> {
  // 1. Work out how many rows to skip
  // page 1 -> 0, page 2 -> 20, page 3 -> 40
  const offset = (page - 1) * PAGE_SIZE;

  // 2. Run query 2 from sqlite3
  const result = await db.execute({
    sql: `
        SELECT i.id, i.title, t.season_number AS season,
               substr(COALESCE(t.season_air_date, t.release_date), 1, 4) AS year,
               s.status, s.at AS marked_at,
               COALESCE(t.season_poster_path, t.poster_path) AS poster_path
        FROM items i
        LEFT JOIN tmdb_details t ON t.item_id = i.id
        JOIN status_history s ON s.id = (
            SELECT id FROM status_history WHERE item_id = i.id
            ORDER BY at DESC, id DESC LIMIT 1
        )
        WHERE i.category = 'tv' AND i.hidden = 0
        ORDER BY s.at DESC, i.id
        LIMIT ? OFFSET ?;
    `,
    args: [PAGE_SIZE, offset],
  });

  // 3. Turn each row into a listItem
  return result.rows.map((row) => ({
    id: String(row.id),
    title: row.season ? `${row.title} S${row.season}` : String(row.title),
    subtitle: null,
    year: row.year ? String(row.year) : null,
    markedAt: String(row.marked_at),
    image: row.poster_path ? `${TMDB_IMAGE}${row.poster_path}` : null,
  }));
}

export async function getBooks(page: number): Promise<ListItem[]> {
  // 1. Work out how many rows to skip
  // page 1 -> 0, page 2 -> 20, page 3 -> 40
  const offset = (page - 1) * PAGE_SIZE;

  // 2. Run query 3 from sqlite3
  const result = await db.execute({
    sql: `
        SELECT i.id, i.title,
               (SELECT group_concat(name, ', ' ORDER BY position)
                FROM book_people
                WHERE item_id = i.id AND role = 'author') AS authors,
               substr(b.pub_date, 1, 4) AS year,
               s.status, s.at AS marked_at, b.cover_url
        FROM items i
        JOIN book_details b ON b.item_id = i.id
        JOIN status_history s ON s.id = (
            SELECT id FROM status_history WHERE item_id = i.id
            ORDER BY at DESC, id DESC LIMIT 1
        )
        WHERE i.category = 'book' AND i.hidden = 0
        ORDER BY s.at DESC, i.id
        LIMIT ? OFFSET ?;
    `,
    args: [PAGE_SIZE, offset],
  });

  // 3. Turn each row into a listItem
  return result.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    subtitle: row.authors ? String(row.authors) : null,
    year: row.year ? String(row.year) : null,
    markedAt: String(row.marked_at),
    image: row.cover_url ? String(row.cover_url) : null,
  }));
}
