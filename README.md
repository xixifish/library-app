# Library App

My own record of the books I've read and the films and TV seasons I've watched, starting
from my Douban history. It feeds the Library page on my personal website.

## What it does

- Imports my Douban exports of the books, films and TV seasons I've finished into a
  SQLite database (`db/library.db`), once.
- Matches films and TV to [TMDB](https://www.themoviedb.org/) for posters. That match
  also tells film from TV. Without a match, a title with "第X季" counts as TV.
- Book titles and authors come from Douban; covers are looked up by ISBN on Google Books.
- A marking tool (`tool/`, a Next.js app) to browse and fix the records, and later to
  add new books, films and TV myself.
- Later, the website's Library page is built from the tool's data.

## Status

- [x] Requirements: [`docs/requirements.md`](docs/requirements.md)
- [x] Explore the data and test TMDB matching (`scripts/explore.py`, `scripts/test_matching.py`)
- [x] Match films and TV to TMDB (`scripts/fetch_tmdb.py`)
- [x] Test a book cover source ([`docs/book-api-test.md`](docs/book-api-test.md))
- [x] Design the database ([`docs/data-model.md`](docs/data-model.md), `db/schema.sql`)
- [x] Fetch book covers (`scripts/fetch_covers.py`) and import everything into the
      database (`scripts/import_db.py`)
- [ ] Marking tool, first version: editing only, running on my laptop (`tool/`)
  - [x] Connect to the database
  - [ ] List screen for book, film and TV, with paging and filters
  - [ ] Item screen
  - [ ] Edit book fields and covers, hide items
- [ ] Export the data and show all three on the website
- [ ] Later in the tool: rating, comment, status, adding new items; then the database
      online (Turso) with sign-in for my account only

## Layout

```
docs/       requirements, decisions and test results
scripts/    Python scripts: TMDB matching, book covers, the database import
db/         schema.sql (the database file itself is not in the repo)
tool/       the marking tool, a Next.js app
data/       my hand-made fixes for the import (data/fixes.json)
raw/        my Douban exports (not in the repo, see below)
cache/      data fetched from TMDB and Google Books (not in the repo)
output/     JSON files from the first plan, scripts/build.py (not in the repo)
```

## Running

### The import (Python)

The scripts use Python 3 and the packages in `requirements.txt`. Set up a virtual
environment once, then activate it before running a script:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python3 scripts/fetch_tmdb.py     # look up TMDB matches into cache/
python3 scripts/fetch_covers.py   # look up book covers into cache/
python3 scripts/import_db.py      # build db/library.db from raw/ + cache/ + data/
```

`import_db.py` deletes and rebuilds the database on every run. Once I start editing in
the marking tool, it must not be run again: the database is then the master copy.

The scripts read `raw/books.json` and `raw/movies.json`. These are my own exports and
contain personal comments, so `raw/` is gitignored and not published. To run the scripts
on your own data, put exports with the same shape there.

API keys go in a `.env` file in this folder (gitignored), never in the code:
`TMDB_TOKEN=<your TMDB Read Access Token>` and `GOOGLE_BOOKS_API_KEY=<your key>`.

### The marking tool (Next.js)

```sh
cd tool
npm install
echo 'DATABASE_URL=file:../db/library.db' > .env.local
npm run dev                       # then open http://localhost:3000
```

It reads the database built by the import. `npm run lint` and `npx tsc --noEmit` check
the code.

## Credits

This project uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise
approved by TMDB.

TMDB data is used under its [terms of use](https://www.themoviedb.org/api-terms-of-use):
non-commercial only, and refreshed at least every 6 months.

## License

[MIT](LICENSE)
