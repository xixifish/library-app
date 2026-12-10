# Requirements: Douban Library

Last updated: 2026-11-26 · Kickoff: short

## Core need

Show everything I've finished reading and watching, taken from my Douban export,
on my website's Library page, grouped into book, film and TV. v1 publishes all three
together (decided 2026-11-26, reversing the earlier "books later").

- **Problem:** my Douban history (~2,200 finished items) lives only on Douban. The
  website's Library shows 7 items I enter by hand.
- **For:** visitors to my personal website (recruiters, people curious about me), and me.
- **Today I:** enter Library items by hand in `data/library.ts`, with covers saved by hand.
- **A good result looks like:** someone opens the Library page, picks "Film", and sees
  every film I've watched, newest first, with covers where available.

## Rules from TMDB's terms

Read on 2026-11-18. My reading, not legal advice.

- Credit TMDB with one of its approved logos and this notice, in an About or Credits
  area: "This website uses TMDB and the TMDB APIs but is not endorsed, certified, or
  otherwise approved by TMDB." The logo must be less prominent than my own name or logo.
  Source: https://www.themoviedb.org/api-terms-of-use §3, logos at
  https://www.themoviedb.org/about/logos-attribution
- Don't keep anything obtained from TMDB longer than 6 months. This is a permission
  rule, not a technical one: saved poster addresses keep working, but TMDB data should be
  fetched again at least every 6 months. A refresh also picks up replaced or corrected
  posters. Source: api-terms-of-use §1.C
- Free for non-commercial use only. Ads or other income on the site would make it
  commercial and need a written agreement. Source:
  https://developer.themoviedb.org/docs/faq, api-terms-of-use §2.A
- Rate limit is around 40 requests per second; back off on a `429` response. Source:
  https://developer.themoviedb.org/docs/rate-limiting

## Data

| Data | Source | Access | Allowed to use? | Checked with a real sample? |
|------|--------|--------|-----------------|-----------------------------|
| Films and TV I've marked | Douban export (纳豆), `raw/movies.json` | One-time export, already done | My own data | Yes: 1,878 records (1,762 watched, 95 want, 21 watching). Stars on 1,749, comments on 1,028, marked dates 2011–2026 (2 missing). Original title on 1,615. No covers, no film/TV type, no IMDb/TMDB id. Cast, year, country etc. in one `info` text. About 349 titles contain "第X季". |
| Books I've marked | Douban list + detail pages, merged into `raw/books.json` (by `merge_books.py`, kept outside the repo) | One-time export, already done | My own data | Yes: 807 records (472 read, 331 want, 4 reading). ISBN on 806, stars on 467, comments on 317. Authors, publisher, date, pages, series as separate fields. Series on 419. No book/manga type. |
| Covers via Douban image links | Douban (`doubanCover` in the book data) | Refused when requested from another site (403) | n/a | Yes: one book cover link tested |
| Book covers by ISBN | Open Library, `covers.openlibrary.org/b/isbn/<ISBN>-L.jpg?default=false` (404 when none) | Public, no key; ISBN cover lookups are rate-limited (about 100 per 5 minutes) | Not checked | Yes: only 3 of 15 sampled read books had a cover (mostly Chinese/Taiwanese editions). 2026-11-26: large covers for 5 of 10 English books, none for Chinese (titles in pinyin). See `docs/book-api-test.md` |
| Book data + covers by ISBN or title/author | Google Books API, `/books/v1/volumes?q=isbn:<ISBN>` or `q=intitle:...+inauthor:...` | API key required (anonymous quota is 0); key in `.env` as `GOOGLE_BOOKS_API_KEY` | Not checked | Yes, 2026-11-26 (`docs/book-api-test.md`): English found 8 of 12 by ISBN, but most covers only 128 px (larger sizes return an "image not available" picture); 6 mainland/Taiwan books found, none with a cover, data thin or wrong; search lists every edition, order unstable |
| Film and TV posters | TMDB API, `/search/multi` by original title or title (see TMDB matching) | Free API key from TMDB account settings, sent as `Authorization: Bearer <Read Access Token>` | Yes, non-commercial with attribution; no keeping data over 6 months (see rules above) | Yes: 7 titles searched by hand on 2026-11-20, 6 matched by the rule, 1 needs a person |
| Book covers (manga included) | Downloaded by me, by hand | Manual | My call | n/a |

## TMDB matching

Decided 2026-11-20, after testing 7 titles by hand with curl, then 21 titles with
`scripts/test_matching.py` (results below).

- **Query:** `originalTitle` if present, else `title`.
  - A trailing `...` is removed: the export cut 48 finished items' `originalTitle`
    short (e.g. `Doctor Strange in the Multiverse of ...`).
  - TV season: the season number comes from "第X季" in Douban's `title` (all 321
    season items have it, Chinese numerals). Its text is removed from the query:
    "第X季" from `title`; "Season 6", "2nd Season", "シーズン1", "시즌 3" from
    `originalTitle`. Other forms (`더 글로리2`, `第2期`, `肆`) are searched as they are.
  - **Fallback** (decided 2026-11-20): if the search returns no results, search again
    with Douban's Chinese `title` (season part removed). The year and season checks
    still apply. The record notes that the fallback query was used.
- **Endpoint:** with `language=zh-CN` (it only sets the language of the results,
  not what is matched). Only the first page of results (20) is read.
  - Items with a season in the title: `/search/tv`, since they must be TV.
    Searching films too would let them push the right show off the first page.
    `/search/tv` results have no `media_type`; the script sets it to `tv`.
    (Decided 2026-11-20.)
  - All other items: `/search/multi`. It returns films and TV together, each with a
    `media_type`, so the match decides film or TV. Skip `person` results.
  - Films use `title` / `release_date`, TV uses `name` / `first_air_date`.
- **Accept:** among the results whose year is within 1 of the year in Douban's `info`,
  the best one, in this order: (1) its (`zh-CN`) title is exactly Douban's Chinese
  `title`; (2) the smaller year difference; (3) the closer full date, when Douban's
  `info` starts with one; (4) TMDB's order. A 1-year gap is normal:
  黑炮事件 is 1986 on Douban and 1985 on TMDB. The year tiebreak (2026-11-21) fixed 6
  matches where a same-year film lost to a TV version or sequel a year off
  (当男人恋爱时, 隧道, 画皮2, 勇敢者的游戏, 海贼王剧场版9, 反叛的童谣).
  The date tiebreak (same day) fixed 5 more, e.g. 白兔糖 2011-08-20 → the live-action
  film released that day, not the anime series.
  The title preference was added 2026-11-21 after the full run: ~170 matches weren't
  TMDB's first result, and ~12 of them were wrong, usually a TV show that only
  contains the title (变形金刚 → *Transformers: Animated*, 布鲁克林 → *Taxi Brooklyn*)
  or a film whose Chinese title differs (暖 → *Eternal Sunshine*, 暖暖内含光). Tested
  offline on the saved candidates: 23 matches change, ~18 clearly for the better.
  Titles are compared after Unicode NFKC normalization and without spaces, since
  Douban writes `哈利·波特与死亡圣器(上)` and TMDB `（上）` (found in the spot check;
  changes only that one match, to Part 1). Not used for TV seasons, which already
  have the season check.
- **TV seasons:** after finding the show, get `/tv/{id}` and check the season's own
  `air_date` against Douban's date, not the show's `first_air_date`. Seasons have
  their own `poster_path`. The `seasons` list in `/tv/{id}` has each season's
  `season_number`, `air_date` and `poster_path`, so this one request serves both the
  check and the details; `/tv/{id}/season/{n}` isn't needed. With several TV
  candidates, check them in order until one passes.
- **Manual list** (a person picks the match, nothing is guessed):
  - no result from TMDB, with the fallback search too;
  - no result within 1 year of Douban's year;
  - no date in Douban's `info` (15 finished items), so no year to check;
  - a TV season whose season number isn't in the show's `seasons` list on TMDB
    (e.g. TMDB counts 物理魔法使马修 第二季 as part of season 1).

  A missing `originalTitle` alone is not a reason: ~243 of the 253 finished items
  without one are Chinese-language, and their `title` is the original title.
- **Title in the original language, poster in English** (decided 2026-11-20; poster
  changed 2026-12-03):
  - Title: TMDB's `original_title` (film) or `original_name` (TV) for matched items.
    Changed 2026-11-20 from Douban's titles: TMDB's are cleaner, and the future
    marking tool will use TMDB, not Douban. Items without a TMDB match fall back to
    Douban's `originalTitle`, else `title`. For a TV season the title is built from the
    show's name and the season number (format still open). TMDB titles count as
    stored TMDB data, so the 6-month rule applies to them.
  - Poster: after matching, request the details (`/movie/{id}` or `/tv/{id}`) with
    `language=en-US` and use that `poster_path`; a season's poster comes from the same
    request. Changed 2026-12-03 from the original language, so one rule covers
    imported items, items added in the marking tool and the 6-month refresh, and no
    poster language needs storing. No language switch is planned. When an item has
    no English poster, TMDB returns the original-language one: in a sample of 60
    non-English items (2026-12-03), 50 got an English poster and the other 10 the same
    poster as the original-language request. (Asking for the original language was
    already uneven: TMDB's `cn` for Cantonese isn't a request language, and 2 of the
    3 Cantonese items in the sample got an English poster that way.)
    Not re-fetched for the import (decided 2026-12-04): imported items keep the
    original-language posters from the 2026-11-21 fetch until the first 6-month
    refresh (due by 2027-05-21), which requests English and switches them over.
    `scripts/fetch_tmdb.py` still asks for the original language, but it isn't
    used after the import.
- **No titles in other languages** (decided 2026-12-03): only the original title is
  kept. This replaces the 2026-11-21 decision to keep TMDB's English and Chinese
  titles (`title_en`, `title_zh`) for a language switch on the site, because no
  language switch is planned.
- **Not needed:** full-width characters (`Ｔ`) match the same as normal ones; running
  time from `info` isn't used unless ties between a film and a show turn up.

| Douban title | Query | Result |
|---|---|---|
| 玛蒂尔达 | 玛蒂尔达 / Matilda | ✓ same film (10830) with both |
| 流人 第六季 | 流人 / Slow Horses | ✗ right show only #18 / ✓ only result (95480); season 6 `air_date` matches Douban exactly |
| 铁拳教育 | 참교육 / 铁拳教育 | ✓ tv (276161) with both; 3 films in results fail the year check |
| 直到T恤干透 | Ｔシャツが乾くまで | ✓ tv (322570), full-width and normal `T` same result |
| 黑炮事件 | 黑炮事件 (no original title) | ✓ film (176643), 1985 vs 1986; a 2019 video essay ruled out by year |
| 哀乐中年 | 哀樂中年 (original title, traditional characters) | ✓ film (176628), 1949 |
| 杨门女将 | 杨门女将 (no date) | ? three exact-name results (2001 tv, 1981 tv, 1960 film); needs a person |

**Script test, 2026-11-20** (`scripts/test_matching.py`, steps 1–3 of the fetch script,
before the `...` and fallback rules). The 7 titles above gave the same results. Of all
21: 13 matched, all correct by eye (no wrong match); 8 manual.

| Douban title | Case | Result |
|---|---|---|
| 奇异博士2：疯狂多元宇宙 | cut-off English title | ✓ film (453395), found despite the `...` |
| 现在不是出轨的问题 | cut-off Korean title | ✗ no results → ✓ tv (301418) once the `...` is removed |
| 美国恐怖故事 第一季 | cut-off title + season | ✗ no results → ✓ tv (1413), season 1, via the fallback `美国恐怖故事` |
| 黑暗荣耀 第二季 | `더 글로리2` | ✗ no results → fallback finds the show (136283), but TMDB has one 16-episode season for both parts: manual |
| 一拳超人 第二季 | `ワンパンマン 第2期` | ✗ no results → ✓ tv (63926), season 2 aired 2019-04-10, via the fallback `一拳超人` |
| 夏目友人帐 第四季 | `夏目友人帳 肆` | ✓ tv (69500), season 4 aired 2012-01-03 (Douban 01-02) |
| 物理魔法使马修 第二季 | season subtitle in the title | manual: show found (204832), but TMDB has only season 1 |
| 动物狂想曲 第一季 | `BEASTARS`, no season marker | ✓ tv (90937), season 1 |
| 鱿鱼游戏 第一季 | `오징어 게임`, no season marker | ✓ tv (93405), season 1 |
| 吐槽大会 第五季 | season, no original title | ✓ tv (84698), season 5 aired on Douban's date |
| 西游记 | no date (`Journey to the West`) | manual, as expected (20 results) |
| 西游记 | common title, 1986 | ✓ tv (13923); the year picks it from 20 versions |
| 杨门女将之女将初征 | no date, two same-name results | manual, as expected |
| 杨门女将之情定穆柯寨 | year only (2001) | ✓ film (1088882) |

The 4 "no results" items led to the `...` and fallback rules. Rerun with both rules
(same day): 16 matched, all correct; 5 manual (3 without a date, 2 where TMDB numbers
the seasons differently: 物理魔法使马修, 黑暗荣耀).

**How fresh it needs to be:** my own records are frozen at the export date
(2026-11-12), with new items added by hand until a recording tool exists. No re-export
planned. TMDB data is refreshed at least every 6 months.

## Scope

- **In v1:**
  - Library page with three categories: book (manga included, decided 2026-11-19, so
    books need no type), film and TV, published together: film/TV output waits for
    books (decided 2026-11-26).
  - Imported books: title, authors and year from Douban (`raw/books.json`); only the
    cover comes from **Google Books only**, looked up by ISBN (`zoom=2` unless it is the
    "image not available" picture, else `zoom=1`, often only 128 px wide). Books with no
    Google cover are **not shown** in v1 (in practice most Chinese books and manga);
    they stay in the raw export and can be added later with the marking tool, where
    any cover can be fixed by hand. (Decided 2026-11-26 after the test in
    `docs/book-api-test.md`. Using one API keeps it simple; Open Library had larger
    covers for about half the English books and is a possible later addition.)
    Book examples are in `docs/output-examples.json` (see below).
  - Order (decided 2026-11-30; replaces "Library page first, tool after" from
    2026-11-22/26): test a book cover source (done) → **marking tool first** (database,
    Douban import with TMDB/Google matches, review and edit screens) → build the output
    files from the database → Library page with all three categories. Reason: the book
    test showed no API has good data and covers for my Chinese books and manga, so I
    fix book data (and unmatched films/TV) in the tool before anything is published.
    The separate book fetch + build step becomes part of the import.
    First version of the tool = **editing only** (decided 2026-12-09): a list to find
    items (by category, with paging; no filters for now, decided 2026-12-10: scanning
    the list is enough), an item page, and
    the edits the Library page needs (book fields and covers, hide). When the imported
    items are good to go, export and publish the Library page; the tool's other
    features (rating, comment, status actions, adding new items) come after that.
  - Every finished (watched) item listed under its category.
  - Film or TV for each item comes from its TMDB match; I fix wrong matches by hand.
  - Film/TV items that TMDB can't match safely go on a manual list for me to check,
    instead of getting a guessed poster (rules in TMDB matching). They are left out
    of the output until I fix them in `data/fixes.json` (decided 2026-11-22; about 55
    items at that point).
  - Each TV season is its own item (Douban lists seasons separately), not grouped
    under one show.
  - Output: one JSON file per category (film, TV) with the chosen data for each
    item. It doesn't need to match the current `data/library.ts` shape.
  - Film and TV covers from TMDB, shown from TMDB's image server, not stored.
  - A simple placeholder card for a matched item that has no poster on TMDB.
    (Replaces the earlier plan to show unmatched items as placeholders, 2026-11-22.)
  - My own decisions go in `data/fixes.json`, keyed by Douban `subjectId`: a TMDB
    match (`id`, `media_type`, `season`), and/or `"hidden": true` to leave an item
    off the site. An entry with only `hidden` means checked and not on TMDB. No
    `hidden` field means shown. (Decided 2026-11-20.) An entry can also give
    `marked_at` (YYYY-MM-DD) for an item whose Douban record has none; the build
    step uses it for the newest-first order (added 2026-11-21).
  - TMDB credit (logo + notice) on the site.
  - Getting the data to the site: after `scripts/build.py`, copy `output/film.json`,
    `output/tv.json` and `output/book.json` into the site repo by hand, then commit and push; Vercel deploys.
    The copies are never edited in the site (decided 2026-11-22).
  - Each matched film/TV card links to its TMDB page, built from the saved
    `media_type`, `id` and season (e.g. `themoviedb.org/movie/176643`,
    `themoviedb.org/tv/95480/season/6`); no URL is stored (decided 2026-11-20).
  - No ratings or comments in v1: they stay private and are left out of the output
    files (decided 2026-11-21). They are kept in my own records (the raw export now,
    the marking tool's data later) for possible use later. When they are shown later
    (decided 2026-11-26): ratings with **one setting for all items** (all shown or
    none, no per-item switch); comments **per item**, only those with
    `comment_public: true` (default false), so nothing is published by accident.
    Where the ratings setting lives (export option, tool setting) is open.
  - Each output item has its current `status` and the date it was set (`marked_at`),
    nothing more. Values are the same for every category: `want` / `in_progress` /
    `done`; the site words them per category ("want to read", "watching"). In v1
    every item is `done`. (Decided 2026-11-22.) Example output:
    `docs/output-examples.json`. Since 2026-11-26 that file is **private and gitignored**:
    it holds complete examples of both the private master record (`record`, with real
    ratings and comments) and the website output (`output`), for film, TV and book.
  - Each output item has its own `id`, not a Douban one: Douban data is only used to
    build the initial records, and items from the marking tool won't have a Douban
    id. For imported items the value is the Douban `subjectId`, so it stays the same
    every time the build runs. An id never changes once given. (Decided 2026-11-22.)
  - Book, film and TV share one card component on the site. Each category's file
    keeps its own fields; the site turns an item into the card's props with a small
    function per category. The same meaning uses the same field name in every file
    (`id`, `status`, `title`, `year`, `marked_at`). (Decided 2026-11-22.)
  - Book fields (decided 2026-11-26, examples in `docs/output-examples.json`): the
    record keeps the cover as `{url, source}` (source `google_books` now, my own
    upload later) and `pub_date` in one format (`YYYY`, `YYYY-MM` or `YYYY-MM-DD`,
    converted from Douban's mixed formats on import). The book output has `id`,
    `status`, `title`, `authors`, `year` (from `pub_date`), `marked_at` and `cover_url`
    (a full URL, unlike films' `poster_path`). Still open: the id format for items
    created in the tool.
  - First version of the site card (decided 2026-12-10): cover, title and marked date
    only. Authors and year are dropped from the card for now; the data stays in the
    database.
  - Tool item page (decided 2026-12-10): shows all of an item's data, with links to
    its Douban page and its Google Books page (books) or TMDB page (film/TV). Book
    fields and `hidden` are editable, added a few at a time (title, cover and hidden
    first). TMDB fields stay read-only (rule from 2026-11-26), so no "edited by me"
    flag is needed. The site picks which fields to show. Details of the 6-month TMDB
    refresh are left for later.
- **Out:** want-to-read/watch items, in-progress items, tags (only on 471 of 1,762
  watched films/TV and 147 of 472 read books; not useful for the site, left out of the output but
  still in the raw export).
- **Later:**
  - A tool to record new books, films and TV myself, in this same repo, that updates the website.
    Built **before** the v1 Library page (decided 2026-11-30; replaces "after the v1
    Library page", 2026-11-22), see Order under In v1.
    - Its master record lives in a **hosted database online**, not on my laptop
      (decided 2026-11-26; replaces "SQLite first, hosted later" from 2026-11-22). Reasons:
      I can record items from anywhere, including my phone, and the data can be used by
      more things later (an API, the website reading it live, other tools). It is
      private, so never in a public repo, and the website may only see the public fields.
    - Path (decided 2026-11-26): build it **locally on SQLite first**, then move it to
      **Turso** (hosted SQLite, same SQL and client library; the move is a change of the
      database URL in `.env` plus uploading the database file) once the first version
      works. Before it goes online it gets **Google sign-in that lets only my account
      in**; it never runs online without login. Built "online-ready" from the start: a
      stack that can be deployed (e.g. Next.js on Vercel, like the site), database URL
      and keys in `.env`, and uploaded cover files kept behind one small function so
      they can move to online storage later.
      Still open: whether the site reads the database live or through my own API, or
      keeps reading exported JSON at first; where uploaded cover files live online.
    - First version planned (2026-11-26): it imports all Douban records (films, TV,
      books) with their API matches; I can see each item's Douban data next to its API
      data (poster/cover), change a wrong match, edit fields, or hide an item. Later:
      search per category that pre-fills a new item from an API, or create it by hand.
    - Editing in the tool (decided 2026-11-26): `id` and `douban_id` are read-only.
      Rating, comment, `comment_public`, `hidden` and every book field are editable.
      Status changes go through actions (add a status with a date, fix or remove an
      entry), not by editing the list. A wrong match is fixed with "change match",
      which fetches the new item's details. Film/TV fields from TMDB (titles, dates,
      posters, season) are not editable, since the 6-month refresh would overwrite
      them; overrides (e.g. `title_override`) can be added later if a real case needs one.
    - Its own data is the master record: private, complete (ratings and comments
      included), with each item's full status history as a list, e.g.
      `[{"status": "want", "at": "2024-03-01"}, {"status": "done", "at": "2026-06-02"}]`.
      The last entry is the current status. Items imported from Douban start with
      one entry, since Douban gives one date. (Decided 2026-11-22.)
    - The website output is built from it and gets only the latest status and its
      date (see In v1).
    - Douban is only the starting point: the current flow (raw + cache + fixes →
      build) becomes a one-time import into this master record, and the build then
      reads the master record. Imported items keep their `id`, and may keep
      `douban_id` as an "imported from" note; `fixes.json` is replaced by editing
      records in the tool. The website files keep the same shape.
    - Books are my own records, not references to an API (decided 2026-11-26): title,
      authors, year, ISBN and a cover file I keep. The tool may search Google Books
      to **pre-fill** the form (data plus a few cover choices); I correct it or type it
      in, e.g. for Chinese books and manga that no API has. The Google id is an
      optional note. Other APIs (e.g. Open Library) are a later task (2026-11-26). Films/TV stay linked
      to TMDB.
    - New items get the English poster, like imported items (decided 2026-12-03;
      replaces the 2026-11-22 rule that new items keep the poster in the search
      language).

## Open questions

- [x] How well does TMDB match my titles, especially Chinese ones? Answered
  2026-11-20 by 7 hand searches and a 21-title script test (no wrong match); the rule
  is in TMDB matching. Still to watch when the script runs on everything: how long
  the manual list gets, and whether a wrong match slips through with the right year.
- [x] Posters in Chinese or in the original language? Original language, titles too
  (see TMDB matching). Posters changed to English on 2026-12-03; titles stay in the
  original language.
- [x] Show Douban's Chinese title as a smaller second line under the original title?
  No: only the original title is shown (decided 2026-11-20).
- [x] For a TV season: show the season's poster or the show's poster? The season's
  poster if it has one, else the show's (decided 2026-11-21).
- [x] Title format for a TV season: `Slow Horses S6` (decided 2026-11-21): TMDB's title
  plus TMDB's season number (`selected.season`), the same numbering as the poster,
  the link and future items added from TMDB.
- [x] The 6-month refresh requests details with `language=<original_language>`, which
  would replace a marking-tool poster in the search language. Save the poster's
  language per item so the refresh uses it, or accept the switch? Neither: every
  poster is requested in English, so the refresh keeps the same poster (decided
  2026-12-03).
- [ ] Confirm in TMDB's image docs that linking to their image server is the intended use.
- [ ] Does saving TMDB ids or poster addresses count as keeping data? If yes, how and
  how often to refresh (at least every 6 months).
- [x] Show ratings and comments in v1, or not? No, neither: they stay private, and the
  output files leave them out (decided 2026-11-21).
- [x] Order inside each category: newest marked first? Yes (decided 2026-11-21).
- [x] A category with ~1,500 films is a long page: fine for v1, or does it need paging
  or search? Paging for v1 (decided 2026-11-21); search later if needed.
- [x] Two Douban items that point to the same TMDB item and season (e.g. both parts of
  黑暗荣耀, which TMDB counts as one season): show both cards; it's only a few items
  (decided 2026-11-21).
- [x] The 2 films with no marked date: where do they go? Both (V字仇杀队, 采访) get
  `marked_at: 2011-02-02` in `data/fixes.json` (decided 2026-11-21). Their Douban
  records are nearly empty (no date, no `info`), so they also have TMDB fixes.
- [x] Items without a TMDB match: link to their Douban page, or no link? Neither:
  they aren't shown until fixed (decided 2026-11-22).
- [ ] Where do my hand fixes (film/TV corrections, missing titles) live so that re-running the
  script, e.g. for the 6-month TMDB refresh, doesn't overwrite them? Suggestion: a
  separate fixes file keyed by Douban id that the script applies last.
- [ ] What is `library-app/` for?
- [x] Book covers: does Google Books find my books by ISBN and by title/author, with
  real covers (not its "image not available" picture) of the right edition? Test by
  hand on ~10 books (English, mainland, Taiwan, manga) before any book code.
  Sample (subjectId / ISBN): 30355759 / 9780735211292 Atomic Habits; 35563599 /
  9781098103965 Python for Data Analysis 3rd Ed; 27062726 / 9787516812969 贾想 I;
  25870991 / 9787513903318 曾国藩的正面与侧面; 26830207 / 9787115427847 设计师要懂心理学2;
  1361873 / 9789574918034 一個女人兩張床; 3114540 / 9789571020112 浪人劍客(03);
  26881891 / 9789865824662 深夜食堂 17; 10345414 / 9789882070370 浪客行 18 (Hong Kong);
  4828606 / 9783469351579 異獸魔都(14) (978-3 is a German prefix, likely bad Douban data).
  For each book note: found by ISBN? found by title+author? real cover? title/author/year
  correct and complete compared with Douban? **Done 2026-11-26**, plus 8 more English
  books and Open Library on the same books; results in `docs/book-api-test.md`. In short:
  no single API has good data and covers for all my books. Google finds English books but
  mostly gives small covers; Open Library has large covers for about half the English
  books; neither has covers for Chinese books, and their Chinese data is thin or wrong.
- [x] Book metadata (title, authors, year): from the API like films, or from Douban for
  imported books? **From Douban** (decided 2026-11-26, after the test; this replaces
  "from the API", decided earlier the same day). The test showed no API with good data
  for all my books, so in the marking tool books are my own records (see Later), and
  Douban's human-curated data (right volume numbers and authors) is the closer match
  for imported books. Only covers come from APIs. Books without a cover are not shown
  in v1 (see In v1); this is acceptable because they are mostly older Chinese books
  (no English-ISBN books before 2016; most books marked in 2024–2025 are English).
- [x] The marking tool can't find a book no API has: hand entry or a second source?
  Both, by design: book records are my own, API search only pre-fills the form
  (decided 2026-11-26, see Later).
- [ ] Book covers for the import: show them from Google's image server (like TMDB
  posters), or download once and store the files? Check Google Books' terms. The marking tool will store its own cover files either way; where
  (site repo `public/`, a storage service) is open too.
