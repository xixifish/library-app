import { Suspense } from "react";
import { getItems, isCategory, type Category } from "@/lib/items";
import { notFound } from "next/navigation";
import Link from "next/link";

const CATEGORY_NAMES: Record<Category, string> = {
  film: "Films",
  tv: "TV",
  book: "Books",
};

// Get items for all three categories
async function ItemList({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { category } = await params;
  const { page } = await searchParams;

  if (!isCategory(category)) notFound();

  let pageNum = Number(page);
  if (!Number.isInteger(pageNum) || pageNum < 1) pageNum = 1;

  const { items, hasNext } = await getItems(category, pageNum);

  return (
    <>
      {/* Category tabs: the current one is bold */}
      <nav className="mb-6 flex gap-4 text-lg">
        {Object.entries(CATEGORY_NAMES).map(([key, name]) => (
          <Link
            key={key}
            href={`/${key}`}
            className={
              key === category
                ? "font-semibold underline underline-offset-4"
                : "text-gray-500 hover:text-foreground"
            }
          >
            {name}
          </Link>
        ))}
      </nav>

      {/* Cover grid: 2 columns on a phone, up to 6 on a wide screen */}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
        {items.map((item) => (
          <Link key={item.id} href={`/${category}/${item.id}`}>
            <li key={item.id}>
              <div className="relative">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.title}
                    className="aspect-[2/3] w-full rounded object-cover"
                  />
                ) : (
                  // Same shape as a cover, so every row lines up
                  <div className="flex aspect-[2/3] w-full items-center justify-center rounded bg-gray-200 text-sm text-gray-500 dark:bg-gray-800">
                    No cover
                  </div>
                )}
                {/* Hidden items stay in the tool but won't go to the website */}
                {item.hidden && (
                  <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-xs font-medium text-white">
                    Hidden
                  </span>
                )}
              </div>
              <p className="mt-2 line-clamp-2 font-medium leading-snug">
                {item.title}
              </p>
              {(item.subtitle || item.year) && (
                <p className="line-clamp-1 text-sm text-gray-500">
                  {[item.subtitle, item.year].filter(Boolean).join(" · ")}
                </p>
              )}
              <p className="whitespace-nowrap text-sm text-gray-500">
                Marked {item.markedAt}
              </p>
            </li>
          </Link>
        ))}
      </ul>

      {/* Paging: Prev on the left, page number in the middle, Next on the right */}
      <nav className="mt-10 flex items-center justify-between text-sm">
        <div className="w-20">
          {pageNum > 1 && (
            <Link
              href={`/${category}?page=${pageNum - 1}`}
              className="rounded border px-3 py-1 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              ← Prev
            </Link>
          )}
        </div>
        <span className="text-gray-500">Page {pageNum}</span>
        <div className="w-20 text-right">
          {hasNext && (
            <Link
              href={`/${category}?page=${pageNum + 1}`}
              className="rounded border px-3 py-1 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              Next →
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}

export default function ListPage(props: PageProps<"/[category]">) {
  return (
    <main className="mx-auto w-full max-w-6xl p-6">
      <Suspense fallback={<p className="text-gray-500">Loading...</p>}>
        <ItemList params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
