import { db } from "./db";
import type { Row } from "@libsql/client";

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

const CATEGORIES = {
  film: {
    // Extra SELECT columns for this category
    columns: `substr(t.release_date, 1, 4) AS year, t.poster_path`,
    // How this category reaches its details table
    join: `LEFT JOIN tmdb_details t ON t.item_id = i.id`,
    // How one databse row becomes a ListItem
    toItem: (row: Row): ListItem => ({
      id: String(row.id),
      title: String(row.title),
      subtitle: null,
      year: row.year ? String(row.year) : null,
      markedAt: String(row.marked_at),
      image: row.poster_path ? `${TMDB_IMAGE}${row.poster_path}` : null,
    }),
  },
  tv: {
    columns: `t.season_number AS season,
              substr(COALESCE(t.season_air_date, t.release_date), 1, 4) AS year, 
              COALESCE(t.season_poster_path, t.poster_path) AS poster_path`,
    join: `LEFT JOIN tmdb_details t ON t.item_id = i.id`,
    toItem: (row: Row): ListItem => ({
      id: String(row.id),
      title: row.season ? `${row.title} S${row.season}` : String(row.title),
      subtitle: null,
      year: row.year ? String(row.year) : null,
      markedAt: String(row.marked_at),
      image: row.poster_path ? `${TMDB_IMAGE}${row.poster_path}` : null,
    }),
  },
  book: {
    columns: `(SELECT group_concat(name, ', ' ORDER BY position)
               FROM book_people
               WHERE item_id = i.id AND role = 'author') AS authors,
              substr(b.pub_date, 1, 4) AS year,
              b.cover_url`,
    join: `LEFT JOIN book_details b ON b.item_id = i.id`,
    toItem: (row: Row): ListItem => ({
      id: String(row.id),
      title: String(row.title),
      subtitle: row.authors ? String(row.authors) : null,
      year: row.year ? String(row.year) : null,
      markedAt: String(row.marked_at),
      image: row.cover_url ? String(row.cover_url) : null,
    }),
  },
};

export type Category = keyof typeof CATEGORIES;

export async function getItems(
  category: Category,
  page: number,
): Promise<{ items: ListItem[]; hasNext: boolean }> {
  const c = CATEGORIES[category];
  const offset = (page - 1) * PAGE_SIZE;

  const result = await db.execute({
    sql: `
      SELECT i.id, i.title, s.at AS marked_at, ${c.columns}
      FROM items i
      ${c.join}
      JOIN status_history s ON s.id = (
        SELECT id FROM status_history
        WHERE item_id = i.id
        ORDER BY at DESC, id DESC
        LIMIT 1
      )
      WHERE i.category = ? AND i.hidden = 0
      ORDER BY s.at DESC, i.id
      LIMIT ? OFFSET ?
    `,
    args: [category, PAGE_SIZE + 1, offset],
  });
  const rows = result.rows.map(c.toItem);
  return {
    items: rows.slice(0, PAGE_SIZE),
    hasNext: rows.length > PAGE_SIZE,
  };
}

export function isCategory(value: string): value is Category {
  return Object.hasOwn(CATEGORIES, value);
}
