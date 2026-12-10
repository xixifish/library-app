import { Suspense } from "react";
import { getFilms, getTv, getBooks } from "@/lib/items";
import { notFound } from "next/navigation";

async function ItemList({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;

  let items;
  if (category === "film") {
    items = await getFilms(1);
  } else if (category === "tv") {
    items = await getTv(1);
  } else if (category === "book") {
    items = await getBooks(1);
  } else {
    notFound();
  }

  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          {item.image && <img src={item.image} alt={item.title} />}
          <p>{item.title}</p>
          {item.subtitle && <p>{item.subtitle}</p>}
          {item.year && <p>{item.year}</p>}
          <p>Marked {item.markedAt}</p>
        </li>
      ))}
    </ul>
  );
}

export default function ListPage(props: PageProps<"/[category]">) {
  return (
    <main>
      <h1>Item List</h1>
      <Suspense fallback={<p>Loading...</p>}>
        <ItemList params={props.params} />
      </Suspense>
    </main>
  );
}
