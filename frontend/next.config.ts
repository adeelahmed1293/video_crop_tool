import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow images from the backend API server
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '3001',
      },
    ],
  },
  // Increase body size limit for large video metadata responses
  experimental: {},
};

export default nextConfig;
