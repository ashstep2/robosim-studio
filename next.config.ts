import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Proxy World Labs CDN to avoid CORS issues in production
  async rewrites() {
    return [
      {
        source: "/cdn-proxy/:path*",
        destination: "https://cdn.marble.worldlabs.ai/:path*",
      },
    ];
  },
};

export default nextConfig;
