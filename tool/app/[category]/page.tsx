import { Suspense } from "react";
import { getFilms } from "@/lib/items";

async function ItemList() {
  const films = await getFilms(1);
  return (
    <ul>
      {films.map((film) => (
        <li key={film.id}>
          {film.image && <img src={film.image} alt={film.title} />}
          <p>{film.title}</p>
          {film.subtitle && <p>{film.subtitle}</p>}
          {film.year && <p>{film.year}</p>}
          <p>Marked {film.markedAt}</p>
        </li>
      ))}
    </ul>
  );
}

export default function ListPage() {
  return (
    <main>
      <h1>Films</h1>
      <Suspense fallback={<p>Loading...</p>}>
        <ItemList />
      </Suspense>
    </main>
  );
}
