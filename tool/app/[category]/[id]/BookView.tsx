import type { Book } from "@/lib/items";
import { setHidden, setCover } from "@/lib/actions";

export function BookView({ book }: { book: Book }) {
  const fields: [string, string | number | null][] = [
    ["Subtitle", book.subtitle],
    ["Original title", book.originalTitle],
    ["Publisher", book.publisher],
    ["Published", book.pubDate],
    ["Pages", book.pages],
    ["ISBN", book.isbn],
    ["Series", book.series],
    ["Rating", book.rating],
    ["Comment", book.comment],
    ["Hidden", book.hidden ? "Yes" : "No"],
    ["Cover source", book.coverSource],
    ["Douban ID", book.doubanId],
    ["Google Books ID", book.googleBooksId],
    ["Created", book.createdAt],
    ["Updated", book.updatedAt],
  ];

  return (
    <div className="flex gap-8">
      {book.coverUrl ? (
        <img src={book.coverUrl} alt="" className="w-48 self-start" />
      ) : (
        <div className="flex h-72 w-48 items-center justify-center bg-gray-100 text-gray-400">
          No cover
        </div>
      )}

      <div>
        <h1 className="text-2xl font-bold">{book.title}</h1>

        <ul className="mt-2">
          {book.people.map((p) => (
            <li key={`${p.role}-${p.name}`}>
              {p.name} <span className="text-gray-500">({p.role})</span>
            </li>
          ))}
        </ul>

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
          {book.statusHistory.map((s) => (
            <li key={`${s.status}-${s.at}`}>
              {s.status} <span className="text-gray-500">({s.at})</span>
            </li>
          ))}
        </ul>

        <form action={setHidden.bind(null, book.id, !book.hidden)}>
          <button className="underline">
            {book.hidden ? "Unhide" : "Hide"}
          </button>
        </form>

        <form action={setCover.bind(null, book.id)}>
          <input
            type="file"
            name="cover"
            accept="image/jpeg,image/png,image/webp"
          />
          <button className="underline">Upload cover</button>
        </form>

        <p className="mt-4 flex gap-4">
          {book.doubanId && (
            <a
              href={`https://book.douban.com/subject/${book.doubanId}/`}
              className="underline"
            >
              Douban
            </a>
          )}
          {book.googleBooksId && (
            <a
              href={`https://books.google.com/books?id=${book.googleBooksId}`}
              className="underline"
            >
              Google Books
            </a>
          )}
        </p>
      </div>
    </div>
  );
}
