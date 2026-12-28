// src/lib/thumbs.ts
import type { ImageLoader } from "next/image";

/**
 * next/image loader that points a photo at its pre-built thumbnail in
 * public/thumbs (see scripts/thumbs.mjs) instead of the image optimizer.
 *
 * `folder` is the photo's folder under src/app/assets, e.g. "parks/zion".
 * It has to be passed in because a static import's URL keeps only the file
 * name (`/_next/static/media/<name>.<hash>.<ext>`), and names like 1.jpg
 * repeat across albums. The hash goes on as `?v=` so replacing a photo
 * under the same name still busts the year-long browser cache.
 */
export function thumbLoader(folder: string): ImageLoader {
  return ({ src, width }) => {
    const file = decodeURIComponent(src.split("?")[0].split("/").pop()!);
    const match = /^(.+)\.([^.]+)\.[^.]+$/.exec(file);
    if (!match) throw new Error(`Unexpected image URL format: ${src}`);
    const [, name, hash] = match;
    return `/thumbs/${folder}/${encodeURIComponent(name)}-${width}.webp?v=${hash}`;
  };
}
