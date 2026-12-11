import { db } from "./db";
import type { Row } from "@libsql/client";

export type ListItem = {
  id: string;
  title: string;
  subtitle: string | null;
  year: string | null;
  markedAt: string;
  image: string | null;
  hidden: boolean;
};

export type StatusHistory = {
  status: "want" | "in_progress" | "done";
  at: string;
}[];

export type Book = {
  id: string;
  category: "book";
  title: string;
  subtitle: string | null;
  rating: number | null;
  comment: string | null;
  hidden: boolean;
  doubanId: string | null;
  createdAt: string;
  updatedAt: string;
  originalTitle: string | null;
  publisher: string | null;
  pubDate: string | null;
  pages: number | null;
  isbn: string | null;
  series: string | null;
  coverUrl: string | null;
  coverSource: string | null;
  googleBooksId: string | null;
  people: { role: "author" | "translator" | "illustrator"; name: string }[];
  statusHistory: StatusHistory;
};

export type ScreenItem = {
  id: string;
  category: "film" | "tv";
  title: string;
  rating: number | null;
  comment: string | null;
  hidden: boolean;
  doubanId: string | null;
  createdAt: string;
  updatedAt: string;
  tmdbId: number | null;
  seasonNumber: number | null;
  releaseDate: string | null;
  posterPath: string | null;
  seasonAirDate: string | null;
  seasonPosterPath: string | null;
  fetchedAt: string | null;
  statusHistory: StatusHistory;
};

const PAGE_SIZE = 20;
export const TMDB_IMAGE = "https://image.tmdb.org/t/p/w185";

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
      hidden: Number(row.hidden) === 1,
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
      hidden: Number(row.hidden) === 1,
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
      hidden: Number(row.hidden) === 1,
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
      SELECT i.id, i.title, i.hidden, s.at AS marked_at, ${c.columns}
      FROM items i
      ${c.join}
      JOIN status_history s ON s.id = (
        SELECT id FROM status_history
        WHERE item_id = i.id
        ORDER BY at DESC, id DESC
        LIMIT 1
      )
      WHERE i.category = ?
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

export async function getBook(id: string): Promise<Book | null> {
  const book = await db.execute({
    sql: `
      SELECT i.id, i.title, i.rating, i.comment, i.hidden, i.douban_id,
             i.created_at, i.updated_at, b.subtitle, b.original_title, b.publisher, 
             b.pub_date, b.pages, b.isbn, b.series, b.cover_url, b.cover_source, b.google_books_id
      FROM items i
      LEFT JOIN book_details b ON i.id=b.item_id
      WHERE i.id = ? AND i.category = 'book'
    `,
    args: [id],
  });

  const row = book.rows[0];
  if (!row) return null;

  const bookPeople = await db.execute({
    sql: `
      SELECT role, name
      FROM book_people
      WHERE item_id = ?
      ORDER BY role, position;
    `,
    args: [id],
  });

  return {
    id: String(row.id),
    category: "book",
    title: String(row.title),
    subtitle: row.subtitle ? String(row.subtitle) : null,
    rating: row.rating ? Number(row.rating) : null,
    comment: row.comment ? String(row.comment) : null,
    hidden: Number(row.hidden) === 1,
    doubanId: row.douban_id ? String(row.douban_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    originalTitle: row.original_title ? String(row.original_title) : null,
    publisher: row.publisher ? String(row.publisher) : null,
    pubDate: row.pub_date ? String(row.pub_date) : null,
    pages: row.pages ? Number(row.pages) : null,
    isbn: row.isbn ? String(row.isbn) : null,
    series: row.series ? String(row.series) : null,
    coverUrl: row.cover_url ? String(row.cover_url) : null,
    coverSource: row.cover_source ? String(row.cover_source) : null,
    googleBooksId: row.google_books_id ? String(row.google_books_id) : null,
    people: bookPeople.rows.map((p) => ({
      role: p.role as Book["people"][number]["role"],
      name: String(p.name),
    })),
    statusHistory: await getStatusHistory(id),
  };
}

export async function getScreenItem(
  category: ScreenItem["category"],
  id: string,
): Promise<ScreenItem | null> {
  const screenItems = await db.execute({
    sql: `
      SELECT i.id, i.category, i.title, i.rating, i.comment, i.hidden, i.douban_id,
             i.created_at, i.updated_at, t.tmdb_id, t.season_number, t.release_date, 
             t.poster_path, t.season_air_date, t.season_poster_path, t.fetched_at
      FROM items i
      LEFT JOIN tmdb_details t ON i.id=t.item_id
      WHERE i.id = ? AND i.category = ?
    `,
    args: [id, category],
  });

  const row = screenItems.rows[0];
  if (!row) return null;

  return {
    id: String(row.id),
    category: row.category as ScreenItem["category"],
    title: String(row.title),
    rating: row.rating ? Number(row.rating) : null,
    comment: row.comment ? String(row.comment) : null,
    hidden: Number(row.hidden) === 1,
    doubanId: row.douban_id ? String(row.douban_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    tmdbId: row.tmdb_id ? Number(row.tmdb_id) : null,
    seasonNumber: row.season_number != null ? Number(row.season_number) : null,
    releaseDate: row.release_date ? String(row.release_date) : null,
    posterPath: row.poster_path ? String(row.poster_path) : null,
    seasonAirDate: row.season_air_date ? String(row.season_air_date) : null,
    seasonPosterPath: row.season_poster_path
      ? String(row.season_poster_path)
      : null,
    fetchedAt: row.fetched_at ? String(row.fetched_at) : null,
    statusHistory: await getStatusHistory(id),
  };
}

export function isCategory(value: string): value is Category {
  return Object.hasOwn(CATEGORIES, value);
}

async function getStatusHistory(id: string): Promise<StatusHistory> {
  const statusHistory = await db.execute({
    sql: `
      SELECT status, at
      FROM status_history
      WHERE item_id = ?
      ORDER BY at DESC;
    `,
    args: [id],
  });
  return statusHistory.rows.map((s) => ({
    status: s.status as StatusHistory[number]["status"],
    at: String(s.at),
  }));
}
