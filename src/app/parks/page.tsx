// src/app/parks/page.tsx
import type { Metadata } from "next";
import Link from "next/link";

import DisplayGrid from "../components/display/DisplayGrid";
import Header from "@/app/components/Header";

import { albums } from "@/lib/rolls";
import { groupAlbumsByYear, hydrateAlbumsWithImages } from "./util/util";

const description = "Film";

// `auto` lets supporting browsers use the grid's real rendered width for
// lazy thumbnails, so it can't drift from the layout. The rest is the
// fallback (non-supporting browsers, and the eager `priority` image):
// one column of the 3-up preview grid, derived from the layout below —
// main padding (px-4/6/12/24/48) → max-w-4xl (896px) cap → two nested
// pl-2/sm:pl-6 indents → two grid gaps (gap-2/sm:gap-4), divided by 3.
// The 896px cap is reached from lg up, fixing a column at (896-48-32)/3.
// Keep in sync if any of those classes change.
const PREVIEW_SIZES = [
  "auto",
  "(min-width: 1024px) 272px",
  "(min-width: 768px) calc((100vw - 176px) / 3)",
  "(min-width: 640px) calc((100vw - 128px) / 3)",
  "calc((100vw - 64px) / 3)",
].join(", ");

export const metadata: Metadata = {
  title: "Rolls",
  description,
  openGraph: { title: "Rolls", description },
  alternates: { canonical: "https://www.ryangumlia.com/parks" },
  robots: { index: true, follow: true },
};

export default async function ParksPage() {
  const albumsByYear = groupAlbumsByYear(albums);
  const albumsWithImagesByYear = await hydrateAlbumsWithImages(albumsByYear);

  return (
    <main className="relative min-h-dvh select-none px-4 py-10 sm:px-6 sm:py-14 md:px-12 md:py-20 lg:px-24 xl:px-48 text-black dark:text-white">
      <Header title="rolls" />
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 border-t border-black dark:border-white" />
        {albumsWithImagesByYear.map(({ year, albums }, yearIdx) => (
          <section key={year} className="mb-12">
            <h2 className="text-xl sm:text-2xl font-medium mb-2">{year}</h2>
            <div className="pl-2 sm:pl-6 space-y-6">
              {albums.map((album, albumIdx) => (
                <section key={album.slug}>
                  <div className="mb-2">
                    #{album.i}:{" "}
                    {album.page ? (
                      <>
                        <Link
                          href={`/parks/${album.slug}`}
                          className="inline-flex items-center gap-1 text-base sm:text-lg font-normal hover:text-neutral-500 transition-colors"
                        >
                          {album.title}
                        </Link>
                        {"→"}
                      </>
                    ) : (
                      <span className="text-base sm:text-lg font-normal">
                        {album.title}
                      </span>
                    )}
                  </div>
                  <div className="pl-2 sm:pl-6">
                    <DisplayGrid
                      title={album.title}
                      images={album.images}
                      folder={`parks/${album.slug}`}
                      priority={yearIdx === 0 && albumIdx === 0}
                      sizes={PREVIEW_SIZES}
                    />
                  </div>
                </section>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
