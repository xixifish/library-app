"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { saveCover } from "./covers";

// Hide or unhide the item
export async function setHidden(id: string, hidden: boolean) {
  await db.execute({
    sql: `
            UPDATE items
            SET hidden = ?,
                updated_at = strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')
            WHERE id = ?
        `,
    args: [hidden ? 1 : 0, id],
  });
  revalidatePath("/", "layout");
}

export async function setCover(id: string, formData: FormData) {
  const file = formData.get("cover");
  // No file chosen: the browser still sends an empty File
  if (!(file instanceof File) || file.size === 0) return;

  const url = await saveCover(id, file);

  await db.execute({
    sql: `
      UPDATE book_details
      SET cover_url = ?, cover_source = 'upload'
      WHERE item_id = ?
    `,
    args: [url, id],
  });
  await db.execute({
    sql: `
      UPDATE items
      SET updated_at = strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')
      WHERE id = ?
    `,
    args: [id],
  });
  revalidatePath("/", "layout");
}
