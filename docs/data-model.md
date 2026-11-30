# Data model: the marking tool's database

Draft, 2026-11-30. This file describes the database behind the marking tool (the app
I'll use to record and edit my books, films and TV; described in `docs/requirements.md`
under Scope → Later). The database holds the complete copy of all my data, including
private things like ratings and comments. The website's JSON files are built from it
and contain only the public parts. Built on SQLite first, then moved to Turso, so
only SQLite types are used: `TEXT`, `INTEGER`. Dates are `TEXT` in ISO format
(`YYYY-MM-DD`) and true/false values are `INTEGER` 0/1, because SQLite has no date or
boolean type.

Full example records (with real ratings and comments) are in the private
`docs/output-examples.json`. This file is public, so the example rows below leave
ratings and comments out.

## Shape

One shared table for every item, plus one detail table for film and TV together and
one for books (decided 2026-11-30). Lists that belong to an item (status history, book
authors and translators) get their own tables, with one row per entry.

```
items ──┬── tmdb_details     (film and TV, 0 or 1 row per item)
        ├── book_details     (books, 1 row per item)
        ├── book_people      (book authors, translators, illustrators, many rows)
        ├── status_history   (every category, many rows)
        └── douban_records   (imported items only, 1 row)
settings                     (one row per setting, not linked to items)
```

## Tables

### `items`

One row per film, TV season or book. Holds what every category has.

| Column | Type | Empty? | Source | Public? | Notes |
|---|---|---|---|---|---|
| `id` | TEXT | no, primary key | import: Douban `subjectId`; tool: open | yes | Never changes. Book and film/TV Douban ids don't overlap in my exports (checked 2026-11-30: 807 book ids, 1,878 movie ids, 0 shared). |
| `category` | TEXT | no | import: which export it came from; film vs TV from the TMDB match, else `第X季` in the title | file choice | `book`, `film` or `tv`. Tells which detail table to read. |
| `title` | TEXT | no | film/TV: TMDB original title (Douban title if unmatched); book: Douban, then edited by me | yes | Kept here so lists and search read one table. For film/TV the TMDB refresh overwrites it. |
| `rating` | INTEGER | yes | Douban `stars`, then me | no (later: one setting for all) | 1–5 or empty. |
| `comment` | TEXT | yes | Douban, then me | no (later: per item) | |
| `comment_public` | INTEGER | no, default 0 | me | — | 1 lets this comment go on the site later. |
| `hidden` | INTEGER | no, default 0 | me (import: `"hidden": true` in `data/fixes.json`) | — | 1 keeps the item off the site. |
| `douban_id` | TEXT | yes, unique | import | no | "Imported from" note; empty for items made in the tool. |
| `created_at` | TEXT | no | the tool | no | When the row was made (import date for Douban items). |
| `updated_at` | TEXT | no | the tool | no | Last edit. |

The current status is **not** a column here: it is the last entry in `status_history`.

### `status_history`

Every status change of every item, in every category.

| Column | Type | Empty? | Source | Public? | Notes |
|---|---|---|---|---|---|
| `id` | INTEGER | no, primary key | the database | no | Auto-numbered. |
| `item_id` | TEXT | no | | — | Points to `items.id`. |
| `status` | TEXT | no | import: `done`; then my actions | yes (latest only) | `want`, `in_progress` or `done`. |
| `at` | TEXT | no | import: Douban `markedAt`, or `marked_at` from `data/fixes.json`; then me | yes (latest only) | `YYYY-MM-DD`. |

Current status = the row with the latest `at`; on the same date, the higher `id`. It
goes by `at`, not by the order rows were added, so fixing an old date keeps the
history in the right order.

### `tmdb_details`

Film and TV data from TMDB. **No row means unmatched** (the ~55 items on the manual
list). "Change match" replaces the row. None of these columns are edited by hand (the
6-month refresh would overwrite them).

| Column | Type | Empty? | Source | Public? | Notes |
|---|---|---|---|---|---|
| `item_id` | TEXT | no, primary key | | — | Points to `items.id`; one row per item. |
| `tmdb_id` | INTEGER | no | TMDB match or my fix | yes | The film's or show's TMDB id. |
| `season_number` | INTEGER | yes | TMDB | yes | TV season; empty for films and for a whole show. |
| `original_language` | TEXT | no | TMDB | no | Used to request posters in the original language. |
| `title_en` | TEXT | yes | TMDB translations | no (later: language switch) | |
| `title_zh` | TEXT | yes | TMDB translations | no (later) | |
| `release_date` | TEXT | yes | TMDB film `release_date` / show `first_air_date` | via `year` | |
| `poster_path` | TEXT | yes | TMDB | via the output's `poster_path` | Film or show poster. |
| `season_air_date` | TEXT | yes | TMDB season | via `year` | |
| `season_poster_path` | TEXT | yes | TMDB season | via `poster_path` | |
| `fetched_at` | TEXT | no | the tool | no | When the TMDB data was last fetched; the refresh runs at least every 6 months. |

There is no `media_type` column: it follows from `items.category` (`film` → `movie`,
`tv` → `tv`), so the two can't disagree.

### `book_details`

Book data. Everything here is my own record, editable in the tool; the import fills it
from Douban, and only the cover comes from Google Books.

| Column | Type | Empty? | Source | Public? | Notes |
|---|---|---|---|---|---|
| `item_id` | TEXT | no, primary key | | — | Points to `items.id`; one row per item. |
| `subtitle` | TEXT | yes | Douban | no | |
| `original_title` | TEXT | yes | Douban `originalTitle` | no | |
| `publisher` | TEXT | yes | Douban | no | |
| `pub_date` | TEXT | yes | Douban `pubDate`, converted | via `year` | `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. |
| `pages` | INTEGER | yes | Douban | no | |
| `isbn` | TEXT | yes | Douban | no | Text, not a number: some ISBNs end in `X`. |
| `series` | TEXT | yes | Douban | no | e.g. `浪人劍客`. |
| `cover_url` | TEXT | yes | import: Google Books; later: my upload | yes, as `cover_url` | Empty → not shown in v1. |
| `cover_source` | TEXT | yes | | no | `google_books` or `upload`; empty exactly when `cover_url` is empty. |
| `google_books_id` | TEXT | yes | Google Books | no | Optional note. |

### `book_people`

Authors, translators and illustrators, one row per name. Kept as text exactly as
Douban or I write them (e.g. `[日] 谷崎润一郎`), not as a separate people table: the
names aren't consistent enough to merge yet.

| Column | Type | Empty? | Source | Public? | Notes |
|---|---|---|---|---|---|
| `item_id` | TEXT | no | | — | Points to `items.id`. |
| `role` | TEXT | no | | authors only | `author`, `translator` or `illustrator`. |
| `position` | INTEGER | no | | | Order within the role, from 1. |
| `name` | TEXT | no | Douban, then me | authors only | |

Primary key: `item_id` + `role` + `position`.

### `douban_records`

The original Douban record for each imported item, so the tool can show "Douban says"
next to the match. Never edited.

| Column | Type | Empty? | Source | Public? | Notes |
|---|---|---|---|---|---|
| `douban_id` | TEXT | no, primary key | | no | Same as `items.douban_id`. |
| `data` | TEXT | no | `raw/books.json` or `raw/movies.json` | no | The whole Douban record as JSON text. |
| `imported_at` | TEXT | no | the tool | no | |

JSON text is fine here because the tool only displays it and never searches inside it.

### `settings`

| Column | Type | Empty? | Notes |
|---|---|---|---|
| `key` | TEXT | no, primary key | e.g. `ratings_public` |
| `value` | TEXT | no | e.g. `0` |

The answer to "where does the one ratings setting live?"

## Example rows

**黑炮事件** (film):

- `items`: `1434269`, `film`, `黑炮事件`, rating/comment (private), `comment_public` 0,
  `hidden` 0, `douban_id` `1434269`
- `status_history`: `1434269`, `done`, `2021-12-05`
- `tmdb_details`: `tmdb_id` 176643, `season_number` empty, `original_language` `zh`,
  `title_en` `The Black Cannon Incident`, `title_zh` `黑炮事件`, `release_date`
  `1985-01-02`, `poster_path` `/8ojeygi8QoAoy5Yz2TVFI98Ine8.jpg`, season columns empty

**Slow Horses S6** (TV season):

- `items`: `36689816`, `tv`, `Slow Horses`, …, `douban_id` `36689816`
- `status_history`: `36689816`, `done`, `2026-10-21`
- `tmdb_details`: `tmdb_id` 95480, `season_number` 6, `original_language` `en`,
  `title_en` `Slow Horses`, `title_zh` empty, `release_date` `2022-04-01`,
  `poster_path` `/AdYr4DjOgXvDUMwu6vEhZy1Rnxk.jpg`, `season_air_date` `2026-09-16`,
  `season_poster_path` `/w2jauz2PeSjFQifDObI3qDen4f7.jpg`

**Atomic Habits** (book):

- `items`: `30355759`, `book`, `Atomic Habits`, …, `douban_id` `30355759`
- `status_history`: `30355759`, `done`, `2024-04-29`
- `book_details`: `subtitle` `An Easy & Proven Way to Build Good Habits & Break Bad
  Ones`, `publisher` `Avery`, `pub_date` `2018-10`, `isbn` `9780735211292`,
  `cover_url` (Google Books, `zoom=2`), `cover_source` `google_books`,
  `google_books_id` `XfFvDwAAQBAJ`
- `book_people`: `30355759`, `author`, 1, `James Clear`

## From the database to the website files

The export builds the same files as now (`output/film.json`, `output/tv.json`,
`output/book.json`; shape in `docs/output-examples.json`):

- Skip items with `hidden` = 1, film/TV items with no `tmdb_details` row, and books
  with no `cover_url`.
- `status`, `marked_at` = the item's latest `status_history` row.
- Film/TV: `year` from `season_air_date` else `release_date`; `poster_path` =
  `season_poster_path` else `poster_path`; `tmdb` = {`tmdb_id`, media type from
  `category`, `season_number`}.
- Book: `year` = first 4 characters of `pub_date`; `authors` = `book_people` rows with
  role `author`, in `position` order.

## From the current files to the database (the import)

- `raw/movies.json` + `cache/tmdb-records.jsonl` (+ `data/fixes.json`) → `items`,
  `status_history`, `tmdb_details`, `douban_records`. The import reads the cache; it
  doesn't call TMDB again.
- `raw/books.json` + a Google Books cover lookup by ISBN → `items`, `status_history`,
  `book_details`, `book_people`, `douban_records`.
- Finished items only, as in v1.

## Choices to check

These are the choices made in this draft. Agree or change each:

1. `title` lives in `items` for all categories (not in the detail tables).
2. No `tmdb_details` row = unmatched, instead of a row with an empty `tmdb_id`.
3. No `media_type` column; it comes from `category`.
4. Authors, translators and illustrators share one `book_people` table with a `role`.
5. The current status is worked out from `status_history`, not stored in `items`.
6. Douban's original records are kept in `douban_records` for the review screen.
7. A `settings` table holds the ratings setting.

Still open: the id format for items made in the tool; the poster-language question for
the TMDB refresh (`docs/requirements.md`, Open questions).
