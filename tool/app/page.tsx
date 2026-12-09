import { Suspense } from "react";
import { db } from "@/lib/db";

// Reads the database on every request, so it must sit inside <Suspense>
// (required because next.config.ts turns on cacheComponents).
async function CategoryCounts() {
  const result = await db.execute(
    "SELECT category, COUNT(*) AS n FROM items GROUP BY category ORDER BY category"
  );

  return (
    <ul className="space-y-1">
      {result.rows.map((row) => (
        <li key={String(row.category)}>
          {String(row.category)}: {String(row.n)}
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <main className="p-8">
      <h1 className="mb-4 text-2xl font-semibold">Library</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <CategoryCounts />
      </Suspense>
    </main>
  );
}
