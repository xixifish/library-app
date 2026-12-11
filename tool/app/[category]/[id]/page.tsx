import { Suspense } from "react";
import { getBook, getScreenItem, isCategory } from "@/lib/items";
import { notFound } from "next/navigation";
import { BookView } from "./BookView";
import { ScreenItemView } from "./ScreenItemView";

// Get one single item with id
async function Item({
  params,
}: {
  params: Promise<{ category: string; id: string }>;
}) {
  const { category, id } = await params;
  if (!isCategory(category)) notFound();

  if (category === "book") {
    const book = await getBook(id);
    if (!book) notFound();
    return <BookView book={book} />;
  }

  const item = await getScreenItem(category, id);
  if (!item) notFound();
  return <ScreenItemView item={item} />;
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
