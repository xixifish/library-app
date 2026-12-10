import { Suspense } from "react";
import { getItems, isCategory } from "@/lib/items";
import { notFound } from "next/navigation";
import Link from "next/link";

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
      <nav>
        {pageNum > 1 && (
          <Link href={`/${category}?page=${pageNum - 1}`}>Prev</Link>
        )}{" "}
        {hasNext && <Link href={`/${category}?page=${pageNum + 1}`}>Next</Link>}
      </nav>
    </>
  );
}

export default function ListPage(props: PageProps<"/[category]">) {
  return (
    <main>
      <h1>Item List</h1>
      <Suspense fallback={<p>Loading...</p>}>
        <ItemList params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
