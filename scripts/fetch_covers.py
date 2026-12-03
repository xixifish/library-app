"""Fetch book covers from Google Books by ISBN, into cache/google-books.jsonl.

Run it before import_db.py, which reads the cache: the import itself never calls
Google. Resumable: books that already have a record are skipped, so a stopped run
continues where it stopped.

Rules (docs/requirements.md, docs/book-api-test.md): Google Books is used only for
the cover. Use the zoom=2 image (good for a card) unless Google sends its "image not
available" picture, else the small zoom=1 image (~128 px wide).

Needs GOOGLE_BOOKS_API_KEY in library-app/.env.

Record per book (one JSON line):
  {"fetch_date", "subjectId", "isbn", "status", "google_books_id", "cover_url", "cover_zoom"}
status: "cover" (found, with a cover), "no_cover" (found, no usable cover),
        "not_found" (Google has no book with this ISBN).
Network errors save no record, so the book is tried again next run.
"""

import argparse
import json
import os
import struct
import sys
import time
from collections import Counter
from datetime import date

import requests
from dotenv import load_dotenv
from douban import ROOT, load_finished_books

RECORDS = ROOT / "cache" / "google-books.jsonl"
API = "https://www.googleapis.com/books/v1/volumes"
REQUEST_DELAY = 0.25  # seconds after every request, API or image, to stay polite

# Google's "image not available" picture: always a PNG of exactly this size at
# zoom=2 (docs/book-api-test.md, round 2). Real covers can be JPEG or PNG (Atomic
# Habits' zoom=2 cover is a 300x450 PNG), so the size is what identifies it.
PLACEHOLDER_SIZE = (300, 391)


def get(url, params=None):
    """One GET request. Stops with an error on a bad answer, so a problem never
    looks like "not found". Waits REQUEST_DELAY afterwards."""
    response = requests.get(url, params=params, timeout=10)
    time.sleep(REQUEST_DELAY)
    response.raise_for_status()
    return response


def find_volume(isbn):
    """The Google Books entry for this ISBN, or None. Google can return several
    editions: prefer one that really lists this ISBN, and among those one with a
    cover."""
    data = get(API, {"q": f"isbn:{isbn}", "key": os.environ["GOOGLE_BOOKS_API_KEY"]}).json()
    items = data.get("items", [])
    if not items:
        return None

    def has_isbn(item):
        ids = item["volumeInfo"].get("industryIdentifiers", [])
        return any(i["identifier"] == isbn for i in ids)

    def has_cover(item):
        return "thumbnail" in item["volumeInfo"].get("imageLinks", {})

    matching = [item for item in items if has_isbn(item)] or items
    with_cover = [item for item in matching if has_cover(item)]
    return (with_cover or matching)[0]


def cover_link(thumbnail, zoom):
    """Google's thumbnail link at another size: https instead of http (the site is
    https), without the page-curl effect, and with the zoom changed."""
    link = thumbnail.replace("http://", "https://").replace("&edge=curl", "")
    return link.replace("zoom=1", f"zoom={zoom}")


def png_size(data):
    """(width, height) if `data` is a PNG image, else None. A PNG starts with an
    8-byte signature, then the IHDR chunk with the width and height at bytes 16-24."""
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        return None
    return struct.unpack(">II", data[16:24])


def is_real_cover(url, placeholder_size=None):
    """Download the image and check it: everything except Google's placeholder
    (a PNG of exactly `placeholder_size`) counts as a real cover."""
    try:
        data = get(url).content
    except requests.HTTPError:
        return False  # no image at this size
    return placeholder_size is None or png_size(data) != placeholder_size


def fetch_record(book):
    record = {
        "fetch_date": date.today().isoformat(),
        "subjectId": book["subjectId"],
        "isbn": book["isbn"],
        "status": "not_found",
        "google_books_id": None,
        "cover_url": None,
        "cover_zoom": None,
    }
    volume = find_volume(book["isbn"])
    if volume is None:
        return record

    record["google_books_id"] = volume["id"]
    record["status"] = "no_cover"
    thumbnail = volume["volumeInfo"].get("imageLinks", {}).get("thumbnail")
    if thumbnail is None:
        return record

    for zoom, placeholder in ((2, PLACEHOLDER_SIZE), (1, None)):
        url = cover_link(thumbnail, zoom)
        if is_real_cover(url, placeholder):
            record.update(status="cover", cover_url=url, cover_zoom=zoom)
            break
    return record


def load_records():
    """All saved records by subjectId; a later line for the same book wins."""
    records = {}
    if RECORDS.exists():
        with open(RECORDS, encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    record = json.loads(line)
                    records[record["subjectId"]] = record
    return records


def append_record(record):
    """Write one record right away, so a stop loses at most the current book."""
    RECORDS.parent.mkdir(exist_ok=True)
    with open(RECORDS, "a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")


def main():
    parser = argparse.ArgumentParser(description="Fetch Google Books covers for Douban books.")
    parser.add_argument("--limit", type=int, help="fetch at most this many books")
    parser.add_argument(
        "--refetch",
        nargs="+",
        metavar="SUBJECT_ID",
        help="fetch only these books, even if they already have a record",
    )
    args = parser.parse_args()

    load_dotenv(ROOT / ".env")
    if not os.environ.get("GOOGLE_BOOKS_API_KEY"):
        sys.exit("GOOGLE_BOOKS_API_KEY is missing: put it in library-app/.env")

    books = [book for book in load_finished_books() if book["isbn"]]
    records = load_records()
    if args.refetch:
        wanted = set(args.refetch)
        todo = [book for book in books if book["subjectId"] in wanted]
    else:
        todo = [book for book in books if book["subjectId"] not in records]
    print(f"{len(books)} finished books with an ISBN, {len(records)} with a record, "
          f"{len(todo)} to fetch.")
    if args.limit is not None:
        todo = todo[: args.limit]

    skipped = 0
    try:
        for number, book in enumerate(todo, start=1):
            try:
                record = fetch_record(book)
            except requests.HTTPError as error:
                # Always set by raise_for_status(), but its type allows None
                code = error.response.status_code if error.response is not None else None
                if code in (400, 403):
                    sys.exit(f"Google says {code}: check GOOGLE_BOOKS_API_KEY in .env")
                if code == 429:
                    sys.exit("Google says 429: daily quota used up. Run again tomorrow.")
                # Only the code: the error text has the request URL, with the key in it
                print(f"[{number}/{len(todo)}] skipped {book['title']}: HTTP {code}")
                skipped += 1
                continue
            except (requests.ConnectionError, requests.Timeout) as error:
                print(f"[{number}/{len(todo)}] skipped {book['title']}: {type(error).__name__}")
                skipped += 1
                continue
            append_record(record)
            zoom = f" zoom={record['cover_zoom']}" if record["cover_zoom"] else ""
            print(f"[{number}/{len(todo)}] {record['status']:9}{zoom:7} {book['title']}")
    except KeyboardInterrupt:
        print("\nStopped. Run again to continue where it stopped.")

    records = load_records().values()
    statuses = Counter(record["status"] for record in records)
    zooms = Counter(record["cover_zoom"] for record in records if record["cover_zoom"])
    print(f"\nRecords: {dict(statuses)}; covers by zoom: {dict(zooms)}. "
          f"Skipped this run (tried again next run): {skipped}.")


if __name__ == "__main__":
    main()
