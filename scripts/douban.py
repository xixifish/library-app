"""Reading the raw Douban exports: finished films/TV and what to search TMDB with,
and finished books with their dates and page counts cleaned up.

Rules: docs/requirements.md, "TMDB matching".
"""

import json
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent  # scripts/ → library-app/
RAW_MOVIES = ROOT / "raw" / "movies.json"
RAW_BOOKS = ROOT / "raw" / "books.json"

# `info` starts with a full or partial date: "1986(中国大陆) / ...",
# "2004-09(柏林电影节) / ...", "2026-09-16(英国) / ...". Only the year is needed.
YEAR_AT_START = re.compile(r"^(\d{4})(?!\d)")
FULL_DATE_AT_START = re.compile(r"^(\d{4})-(\d{2})-(\d{2})")

# The season number comes from Douban's Chinese title: every season item has
# "第X季" there, while `originalTitle` writes it many ways (or not at all).
SEASON_IN_TITLE = re.compile(r"\s*第([一二三四五六七八九十\d]+)季")

# Season text to remove from `originalTitle` before searching. Covers the common
# forms in the data; anything else is searched as it is.
SEASON_IN_ORIGINAL = [
    re.compile(r"\s*Season\s*\d+", re.IGNORECASE),  # Slow Horses Season 6
    re.compile(r"\s*\d+(st|nd|rd|th)\s+Season", re.IGNORECASE),  # BEASTARS 2nd Season
    re.compile(r"\s*シーズン\s*\d+"),  # 全裸監督 シーズン1
    re.compile(r"\s*시즌\s*\d+"),  # 오징어 게임 시즌 3
]

CHINESE_DIGITS = {
    "一": 1,
    "二": 2,
    "三": 3,
    "四": 4,
    "五": 5,
    "六": 6,
    "七": 7,
    "八": 8,
    "九": 9,
}


def load_finished_movies():
    with open(RAW_MOVIES, encoding="utf-8") as f:
        records = json.load(f)["records"]
    return [movie for movie in records if movie["status"] == "collect"]


def chinese_number(text):
    """'六' → 6, '十' → 10, '十二' → 12, '二十一' → 21, '3' → 3."""
    if text.isdigit():
        return int(text)
    if "十" in text:
        tens, _, ones = text.partition("十")
        return CHINESE_DIGITS.get(tens, 1) * 10 + CHINESE_DIGITS.get(ones, 0)
    return CHINESE_DIGITS[text]


def parse_date(text):
    """A full date at the start of the text ('2011-08-20(日本) / ...' or
    '2011-08-20') as a date, or None if it isn't a full YYYY-MM-DD date."""
    match = FULL_DATE_AT_START.match(text or "")
    if not match:
        return None
    try:
        return date(*map(int, match.groups()))
    except ValueError:  # e.g. a month of 00
        return None


def parse_year(info):
    """The year at the start of `info`, or None if it doesn't start with a date."""
    match = YEAR_AT_START.match(info or "")
    return int(match.group(1)) if match else None


def parse_season(title):
    """The season number from '流人 第六季', or None for a film or a whole show."""
    match = SEASON_IN_TITLE.search(title)
    return chinese_number(match.group(1)) if match else None


def build_query(movie, season):
    """`originalTitle` if present, else `title`; season text removed for a season item."""
    original = movie["originalTitle"].strip()
    # The export cut some long original titles short: "Doctor Strange in the
    # Multiverse of ...". Search with the part that's there.
    if original.endswith("..."):
        original = original.removesuffix("...").strip()
    query = original or movie["title"]
    if season is not None:
        if original:
            for pattern in SEASON_IN_ORIGINAL:
                query = pattern.sub("", query)
        else:
            query = SEASON_IN_TITLE.sub("", query)
    return query.strip()


def build_fallback_query(movie):
    """Douban's Chinese title without the season part: the second search when the
    first finds nothing (e.g. '黑暗荣耀 第二季' → '黑暗荣耀')."""
    return SEASON_IN_TITLE.sub("", movie["title"]).strip()


def build_search(movie):
    """`fallback_query` stays None unless the fallback search is used."""
    season = parse_season(movie["title"])
    return {
        "query": build_query(movie, season),
        "year": parse_year(movie["info"]),
        "season": season,
        "fallback_query": None,
    }


def load_finished_books():
    """Finished books from raw/books.json (a plain list, unlike movies.json)."""
    with open(RAW_BOOKS, encoding="utf-8") as f:
        books = json.load(f)
    return [book for book in books if book["status"] == "collect"]


# Douban's `pubDate` comes in many shapes: "2018-10", "2018-1", "1999/12/10",
# "2003年5月", "2000/04", "1998". Year, then an optional month, then an optional day.
PUB_DATE = re.compile(r"(\d{4})(?:[-/年.](\d{1,2})月?(?:[-/.](\d{1,2})日?)?)?")
PUB_DATE_DIGITS = re.compile(r"(\d{4})(\d{2})(\d{2})?")  # "20101015", "201005"
PUB_DATE_ROC = re.compile(r"民(?:国|國)?(\d{1,3})")  # "民88": Taiwan's calendar, 1911 + 88


def normalize_pub_date(text):
    """`pubDate` as YYYY, YYYY-MM or YYYY-MM-DD; None if empty or not understood.
    A month or day that can't be real (e.g. 13) is dropped, keeping the year."""
    text = text.strip()
    if not text:
        return None

    match = PUB_DATE.fullmatch(text) or PUB_DATE_DIGITS.fullmatch(text)
    if match:
        year, month, day = match.groups()
    else:
        match = PUB_DATE_ROC.fullmatch(text)
        if not match:
            return None
        year, month, day = str(1911 + int(match.group(1))), None, None

    if month is None or not 1 <= int(month) <= 12:
        return year
    if day is None or not 1 <= int(day) <= 31:
        return f"{year}-{int(month):02d}"
    return f"{year}-{int(month):02d}-{int(day):02d}"


def parse_pages(text):
    """`pages` is text: "350", "350页", "350 頁" or "". → 350, or None."""
    match = re.match(r"\s*(\d+)", text)
    return int(match.group(1)) if match else None
