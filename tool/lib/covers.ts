import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const COVERS_DIR = path.join(process.cwd(), "public", "covers");

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Save an uploaded cover and returns the URL the page can show
// The only place that knows where covers live: change this when they move online
export async function saveCover(id: string, file: File): Promise<string> {
  const ext = EXTENSIONS[file.type];

  if (!ext) throw new Error(`Unsupported image type: ${file.type}`);

  const bytes = Buffer.from(await file.arrayBuffer());
  await mkdir(COVERS_DIR, { recursive: true });
  await writeFile(path.join(COVERS_DIR, `${id}.${ext}`), bytes);

  return `/covers/${id}.${ext}?v=${Date.now()}`;
}
