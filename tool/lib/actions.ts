"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";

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
