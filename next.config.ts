import type { NextConfig } from "next";
import thumbWidths from "./src/lib/thumbWidths.json";

const nextConfig: NextConfig = {
  images: {
    // The widths scripts/thumbs.mjs pre-builds. next/image only ever asks for
    // widths listed here, so the two must match (hence the shared file).
    deviceSizes: thumbWidths,
    imageSizes: [],
    // Deployed pages use pre-built thumbnails and never hit the optimizer;
    // the settings below only cover grids without a `folder` (local drafts).
    qualities: [75],
    // Photos are immutable once published, so cache each optimized variant
    // indefinitely instead of Next's 4h default (which was causing repeated
    // re-optimization/cache-write churn on every-page-view-after-expiry).
    minimumCacheTTL: 31536000,
  },
  async headers() {
    return [
      {
        // Safe to cache forever: thumbLoader versions each URL by photo hash.
        source: "/thumbs/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      // Let post clips be static-imported next to their photos: Turbopack
      // has no built-in mp4 handling, and `asset` emits the file and
      // resolves the import to its hashed URL (typed in src/video.d.ts).
      "*.mp4": { type: "asset" },
    },
  },
};

export default nextConfig;
