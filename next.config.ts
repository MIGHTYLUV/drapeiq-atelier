import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "api.clothsyai.fabricvton.com",
      },
    ],
  },
};

export default nextConfig;
