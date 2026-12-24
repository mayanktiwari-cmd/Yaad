import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Resized photos are local object URLs; no server image optimizer needed.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
