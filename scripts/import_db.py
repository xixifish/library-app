"""Import the Douban data into the marking tool's database, db/library.db.

The database is rebuilt from scratch on every run, so the script can be run
again after the sources change (raw exports, TMDB cache, fixes).

WARNING: only until I start editing in the marking tool. A run deletes the
database, so it would erase every edit made in the tool. After that the
database is the master copy and this script is retired, along with
data/fixes.json (its last job is carrying 2 marked_at dates in here).
Tables: db/schema.sql. Rules: docs/data-model.md.

Step 1: Start fresh: delete the old database and create the tables.
Step 2: Films and TV (raw/movies.json + TMDB cache + data/fixes.json).
Step 3: Books (raw/books.json), with covers from cache/google-books.jsonl
        (run fetch_covers.py first; books without a record get no cover).
"""

import sqlite3
from datetime import datetime

from douban import (
    ROOT,
    load_finished_books,
    load_finished_movies,
    normalize_pub_date,
    parse_pages,
    parse_season,
)
from fetch_covers import load_records as load_cover_records
from fetch_tmdb import load_fixes, load_records

DB = ROOT / "db" / "library.db"
SCHEMA = ROOT / "db" / "schema.sql"

# One timestamp for the whole run: every row made by this import gets the same
# created_at / updated_at.
NOW = datetime.now().isoformat(timespec="seconds")


def empty_to_none(value):
    """Douban uses "" for 'nothing'; the database uses empty (NULL)."""
    return value if value != "" else None


def create_database():
    """Delete the old database file and create an empty one from schema.sql.
    Returns the open connection."""
    DB.unlink(missing_ok=True)  # no error if there is no file yet
    conn = sqlite3.connect(DB)
    conn.executescript(SCHEMA.read_text(encoding="utf-8"))
    # SQLite only checks REFERENCES when this is on, and it is off again
    # for every new connection, so it is set here, not in schema.sql.
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def insert_item(conn, item_id, category, title, movie_or_book, hidden):
    """One row in `items`. Used for films/TV and books: both Douban exports
    have `stars` and `comment`."""
    conn.execute(
        """
        INSERT INTO items (id, category, title, rating, comment, hidden,
                           douban_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item_id,
            category,
            title,
            movie_or_book["stars"],  # my rating; Douban's average is "rating"
            empty_to_none(movie_or_book["comment"]),
            1 if hidden else 0,
            item_id,  # imported items: id = douban_id = subjectId
            NOW,
            NOW,
        ),
    )


def insert_status(conn, item_id, at):
    conn.execute(
        "INSERT INTO status_history (item_id, status, at) VALUES (?, ?, ?)",
        (item_id, "done", at),
    )


def insert_tmdb_details(conn, item_id, selected, fetched_at):
    """`selected` is the match part of a TMDB cache record; `fetched_at` its
    record's fetch_date."""
    details = selected["details"]
    season = details["season"]  # None for films and whole shows
    conn.execute(
        """
        INSERT INTO tmdb_details (item_id, tmdb_id, season_number, release_date,
                                  poster_path, season_air_date, season_poster_path,
                                  fetched_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item_id,
            selected["id"],
            selected["season"],
            details["release_date"],
            details["poster_path"],
            season["air_date"] if season else None,
            season["poster_path"] if season else None,
            fetched_at,
        ),
    )


def import_movies(conn):
    """Step 2: every finished film and TV item. Matched items get a
    `tmdb_details` row; unmatched ones get none (no row = unmatched)."""
    fixes = load_fixes()
    records = load_records()
    counts = {"film": 0, "tv": 0, "matched": 0, "unmatched": 0, "hidden": 0}

    for movie in load_finished_movies():
        item_id = movie["subjectId"]
        fix = fixes.get(item_id, {})
        # Unmatched: no record at all, or a record whose `selected` is None
        record = records.get(item_id) or {}
        selected = record.get("selected")
        matched = selected is not None

        if selected is not None:
            category = "film" if selected["media_type"] == "movie" else "tv"
            title = selected["details"]["original_title"]
        else:
            # No TMDB data: film or TV from 第X季 in the Chinese title,
            # title from Douban (original title, else the Chinese title)
            category = "tv" if parse_season(movie["title"]) is not None else "film"
            title = movie["originalTitle"] or movie["title"]

        insert_item(conn, item_id, category, title, movie, fix.get("hidden"))
        insert_status(conn, item_id, fix.get("marked_at") or movie["markedAt"])
        if selected is not None:
            insert_tmdb_details(conn, item_id, selected, record["fetch_date"])

        counts[category] += 1
        counts["matched" if matched else "unmatched"] += 1
        if fix.get("hidden"):
            counts["hidden"] += 1

    print(
        f"films/TV: {counts['film']} film, {counts['tv']} tv "
        f"({counts['matched']} matched, {counts['unmatched']} unmatched, "
        f"{counts['hidden']} hidden)"
    )


# Douban's list name → `book_people.role`
PEOPLE_ROLES = {"authors": "author", "translators": "translator", "illustrators": "illustrator"}


def insert_book_details(conn, item_id, book, cover):
    """`cover` is the book's record from fetch_covers.py, or None if it has none
    (no ISBN, or not fetched yet)."""
    cover = cover or {}
    conn.execute(
        """
        INSERT INTO book_details (item_id, subtitle, original_title, publisher,
                                  pub_date, pages, isbn, series,
                                  cover_url, cover_source, google_books_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item_id,
            empty_to_none(book["subtitle"]),
            empty_to_none(book["originalTitle"]),
            empty_to_none(book["publisher"]),
            normalize_pub_date(book["pubDate"]),
            parse_pages(book["pages"]),
            empty_to_none(book["isbn"]),
            empty_to_none(book["series"]),
            cover.get("cover_url"),
            # empty exactly when cover_url is empty (docs/data-model.md)
            "google_books" if cover.get("cover_url") else None,
            cover.get("google_books_id"),
        ),
    )


def insert_book_people(conn, item_id, book):
    """One row per name, numbered from 1 within each role, in Douban's order."""
    count = 0
    for list_name, role in PEOPLE_ROLES.items():
        for position, name in enumerate(book[list_name], start=1):
            conn.execute(
                "INSERT INTO book_people (item_id, role, position, name) VALUES (?, ?, ?, ?)",
                (item_id, role, position, name.strip()),
            )
            count += 1
    return count


def import_books(conn):
    """Step 3: every finished book. A book with no title gets a placeholder and
    is hidden, so it can be fixed in the tool without reaching the site."""
    fixes = load_fixes()
    covers = load_cover_records()
    counts = {"book": 0, "people": 0, "hidden": 0, "cover": 0}

    for book in load_finished_books():
        item_id = book["subjectId"]
        fix = fixes.get(item_id, {})
        title = book["title"].strip()
        hidden = fix.get("hidden")

        if not title:
            title = f"(no title) ISBN {book['isbn'] or 'unknown'}"
            hidden = True
            print(f"warning: book {item_id} has no title; imported as {title!r}, hidden")

        insert_item(conn, item_id, "book", title, book, hidden)
        insert_status(conn, item_id, fix.get("marked_at") or book["markedAt"])
        cover = covers.get(item_id)
        insert_book_details(conn, item_id, book, cover)
        counts["people"] += insert_book_people(conn, item_id, book)

        counts["book"] += 1
        if hidden:
            counts["hidden"] += 1
        if cover and cover["cover_url"]:
            counts["cover"] += 1

    print(
        f"books: {counts['book']} ({counts['cover']} with a cover, "
        f"{counts['people']} people rows, {counts['hidden']} hidden)"
    )


def main():
    conn = create_database()
    import_movies(conn)
    import_books(conn)

    tables = [
        row[0]
        for row in conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
        )
    ]
    print(f"created {DB.relative_to(ROOT)} with tables: {', '.join(tables)}")

    conn.commit()
    conn.close()


if __name__ == "__main__":
    main()
