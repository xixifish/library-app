import { TMDB_IMAGE, type ScreenItem } from "@/lib/items";
import { setHidden, setTmdbMatch } from "@/lib/actions";

export function ScreenItemView({ item }: { item: ScreenItem }) {
  const poster = item.seasonPosterPath ?? item.posterPath;

  const fields: [string, string | number | null][] = [
    ["Type", item.category === "film" ? "Film" : "TV"],
    ["Season", item.seasonNumber],
    ["Released", item.releaseDate],
    ["Season aired", item.seasonAirDate],
    ["Rating", item.rating],
    ["Comment", item.comment],
    ["Hidden", item.hidden ? "Yes" : "No"],
    ["Douban ID", item.doubanId],
    ["TMDB ID", item.tmdbId],
    ["TMDB fetched", item.fetchedAt],
    ["Created", item.createdAt],
    ["Updated", item.updatedAt],
  ];

  const tmdbType = item.category === "film" ? "movie" : "tv";
  const tmdbUrl =
    item.seasonNumber != null
      ? `https://www.themoviedb.org/tv/${item.tmdbId}/season/${item.seasonNumber}`
      : `https://www.themoviedb.org/${tmdbType}/${item.tmdbId}`;

  return (
    <div className="flex gap-8">
      {poster ? (
        <img
          src={`${TMDB_IMAGE}${poster}`}
          alt=""
          className="w-48 self-start"
        />
      ) : (
        <div className="flex h-72 w-48 items-center justify-center bg-gray-100 text-gray-400">
          No poster
        </div>
      )}

      <div>
        <h1 className="text-2xl font-bold">{item.title}</h1>

        {item.tmdbId == null && (
          <p className="mt-2 text-amber-700">Not matched on TMDB</p>
        )}

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {fields.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-gray-500">{label}</dt>
              <dd>{value ?? "—"}</dd>
            </div>
          ))}
        </dl>

        <h2 className="mt-4 font-semibold">History</h2>
        <ul className="mt-2">
          {item.statusHistory.map((s) => (
            <li key={`${s.status}-${s.at}`}>
              {s.status} <span className="text-gray-500">({s.at})</span>
            </li>
          ))}
        </ul>

        <form action={setHidden.bind(null, item.id, !item.hidden)}>
          <button className="underline">
            {item.hidden ? "Unhide" : "Hide"}
          </button>
        </form>

        <form
          action={setTmdbMatch.bind(null, item.id)}
          className="mt-4 flex gap-2"
        >
          <select
            name="type"
            defaultValue={item.category === "film" ? "movie" : "tv"}
          >
            <option value="movie">Film</option>
            <option value="tv">TV</option>
          </select>
          <input
            name="tmdbId"
            placeholder="TMDB id"
            defaultValue={item.tmdbId ?? ""}
            className="w-24 border px-1"
          />
          <input
            name="season"
            placeholder="Season"
            defaultValue={item.seasonNumber ?? ""}
            className="w-16 border px-1"
          />
          <button className="underline">Fetch from TMDB</button>
        </form>

        <p className="mt-4 flex gap-4">
          {item.doubanId && (
            <a
              href={`https://movie.douban.com/subject/${item.doubanId}/`}
              className="underline"
            >
              Douban
            </a>
          )}
          {item.tmdbId != null && (
            <a href={tmdbUrl} className="underline">
              TMDB
            </a>
          )}
        </p>
      </div>
    </div>
  );
}
