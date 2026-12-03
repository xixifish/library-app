CREATE TABLE
    items (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL CHECK (category IN ('book', 'film', 'tv')),
        title TEXT NOT NULL,
        rating INTEGER CHECK (rating BETWEEN 1 AND 5),
        comment TEXT,
        hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
        douban_id TEXT UNIQUE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );

CREATE TABLE
    status_history (
        id INTEGER PRIMARY KEY,
        item_id TEXT NOT NULL REFERENCES items (id),
        status TEXT NOT NULL CHECK (status IN ('want', 'in_progress', 'done')),
        at TEXT NOT NULL
    );

CREATE TABLE
    tmdb_details (
        item_id TEXT PRIMARY KEY REFERENCES items (id),
        tmdb_id INTEGER NOT NULL,
        season_number INTEGER,
        release_date TEXT,
        poster_path TEXT,
        season_air_date TEXT,
        season_poster_path TEXT,
        fetched_at TEXT NOT NULL
    );

CREATE TABLE
    book_details (
        item_id TEXT PRIMARY KEY REFERENCES items (id),
        subtitle TEXT,
        original_title TEXT,
        publisher TEXT,
        pub_date TEXT,
        pages INTEGER,
        isbn TEXT,
        series TEXT,
        cover_url TEXT,
        cover_source TEXT CHECK (cover_source IN ('google_books', 'upload')),
        google_books_id TEXT
    );

CREATE TABLE
    book_people (
        item_id TEXT NOT NULL REFERENCES items (id),
        role TEXT NOT NULL CHECK (role IN ('author', 'translator', 'illustrator')),
        position INTEGER NOT NULL,
        name TEXT NOT NULL,
        PRIMARY KEY (item_id, role, position)
    );