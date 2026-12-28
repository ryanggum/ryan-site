// Pre-builds the grid thumbnails into public/thumbs/, mirroring the folders
// under src/app/assets, so the site never calls Vercel's image optimizer.
//
//   npm run thumbs          generate missing/outdated thumbnails, prune old ones
//   npm run thumbs:check    verify only (runs before every build)
//
// The output and scripts/thumbs-manifest.json are committed. The manifest
// records each source photo's hash, which is how a replaced photo is noticed.

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = path.join(ROOT, "src/app/assets");
const OUT = path.join(ROOT, "public/thumbs");
const MANIFEST = path.join(ROOT, "scripts/thumbs-manifest.json");
const WIDTHS = JSON.parse(
  readFileSync(path.join(ROOT, "src/lib/thumbWidths.json"), "utf8"),
);
const QUALITY = 75;
const WORKERS = 4;
// Gitignored draft folders; never deployed.
const SKIP = ["posts/jmt-raw/"];

const checkOnly = process.argv.includes("--check");

const walk = async (dir, pattern) =>
  existsSync(dir)
    ? (await readdir(dir, { recursive: true }))
        .map((f) => f.split(path.sep).join("/"))
        .filter((f) => pattern.test(f))
        .sort()
    : [];

const outputsFor = (photo) =>
  WIDTHS.map((w) => ({
    width: w,
    file: `${photo.replace(/\.[^.]+$/, "")}-${w}.webp`,
  }));

async function pool(items, fn) {
  const queue = items.slice();
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      while (queue.length) await fn(queue.shift());
    }),
  );
}

const photos = (await walk(ASSETS, /\.(jpe?g|png)$/i)).filter(
  (f) => !SKIP.some((prefix) => f.startsWith(prefix)),
);

// a.jpg and a.png in one folder would write to the same thumbnail.
const owners = new Map();
for (const photo of photos) {
  const key = outputsFor(photo)[0].file.toLowerCase();
  if (owners.has(key)) {
    console.error(`Same thumbnail name: ${owners.get(key)} and ${photo}`);
    process.exit(1);
  }
  owners.set(key, photo);
}

const old = existsSync(MANIFEST)
  ? JSON.parse(await readFile(MANIFEST, "utf8"))
  : { photos: {} };
const sameSettings =
  old.quality === QUALITY && String(old.widths) === String(WIDTHS);

const hashes = {};
const stale = [];
await pool(photos, async (photo) => {
  const data = await readFile(path.join(ASSETS, photo));
  hashes[photo] = createHash("sha256").update(data).digest("hex").slice(0, 16);
  const ok =
    sameSettings &&
    old.photos[photo] === hashes[photo] &&
    outputsFor(photo).every(({ file }) => existsSync(path.join(OUT, file)));
  if (!ok) stale.push(photo);
});
stale.sort();

// Thumbnails whose source photo (or width) is gone: deleted or renamed.
const wanted = new Set(photos.flatMap((p) => outputsFor(p).map((o) => o.file)));
const orphans = (await walk(OUT, /\.webp$/)).filter((f) => !wanted.has(f));

if (checkOnly) {
  if (stale.length || orphans.length) {
    if (stale.length)
      console.error(
        `${stale.length} photo(s) have missing or outdated thumbnails:\n` +
          stale.map((f) => `  ${f}`).join("\n"),
      );
    if (orphans.length)
      console.error(
        `${orphans.length} leftover thumbnail(s) from removed or renamed photos:\n` +
          orphans.map((f) => `  ${f}`).join("\n"),
      );
    console.error('Run "npm run thumbs" and commit the result.');
    process.exit(1);
  }
  console.log(`Thumbnails up to date (${photos.length} photos).`);
  process.exit(0);
}

const { default: sharp } = await import("sharp");
sharp.concurrency(1); // the pool supplies the parallelism

// Prune before generating: on macOS a capitalization-only rename makes the old
// and new names the same file, so pruning last would delete the new thumbnail.
for (const file of orphans) await rm(path.join(OUT, file));

await pool(stale, async (photo) => {
  const input = await readFile(path.join(ASSETS, photo));
  await mkdir(path.dirname(path.join(OUT, photo)), { recursive: true });
  for (const { width, file } of outputsFor(photo)) {
    await sharp(input)
      .rotate() // bake in EXIF orientation; the tag is dropped on output
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toFile(path.join(OUT, file));
  }
});

const sorted = Object.fromEntries(photos.map((p) => [p, hashes[p]]));
await writeFile(
  MANIFEST,
  JSON.stringify(
    { quality: QUALITY, widths: WIDTHS, photos: sorted },
    null,
    2,
  ) + "\n",
);
console.log(
  `${stale.length} photo(s) generated, ${photos.length - stale.length} already current, ${orphans.length} old file(s) removed.`,
);
