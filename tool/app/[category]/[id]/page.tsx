import { Suspense } from "react";
import { getBook } from "@/lib/items";
import { notFound } from "next/navigation";

// Get one single book item with id
async function Item({
  params,
}: {
  params: Promise<{ category: string; id: string }>;
}) {
  const { category, id } = await params;
  if (category !== "book") notFound();

  const item = await getBook(id);
  if (!item) notFound();

  const fields: [string, string | number | null][] = [
    ["Subtitle", item.subtitle],
    ["Original title", item.originalTitle],
    ["Publisher", item.publisher],
    ["Published", item.pubDate],
    ["Pages", item.pages],
    ["ISBN", item.isbn],
    ["Series", item.series],
    ["Rating", item.rating],
    ["Comment", item.comment],
    ["Hidden", item.hidden ? "Yes" : "No"],
    ["Cover source", item.coverSource],
    ["Douban ID", item.doubanId],
    ["Google Books ID", item.googleBooksId],
    ["Created", item.createdAt],
    ["Updated", item.updatedAt],
  ];

  return (
    <div className="flex gap-8">
      {item.coverUrl ? (
        <img src={item.coverUrl} alt="" className="w-48 self-start" />
      ) : (
        <div className="flex h-72 w-48 items-center justify-center bg-gray-100 text-gray-400">
          No cover
        </div>
      )}

      <div>
        <h1 className="text-2xl font-bold">{item.title}</h1>

        <ul className="mt-2">
          {item.people.map((p) => (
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
          {item.statusHistory.map((s) => (
            <li key={`${s.status}-${s.at}`}>
              {s.status} <span className="text-gray-500">({s.at})</span>
            </li>
          ))}
        </ul>

        <p className="mt-4 flex gap-4">
          {item.doubanId && (
            <a
              href={`https://book.douban.com/subject/${item.doubanId}/`}
              className="underline"
            >
              Douban
            </a>
          )}
          {item.googleBooksId && (
            <a
              href={`https://books.google.com/books?id=${item.googleBooksId}`}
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

export default function ItemPage(props: PageProps<"/[category]/[id]">) {
  return (
    <main className="mx-auto w-full max-w-6xl p-6">
      <Suspense fallback={<p>Loading…</p>}>
        <Item params={props.params} />
      </Suspense>
    </main>
  );
}
