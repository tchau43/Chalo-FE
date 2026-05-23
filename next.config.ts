import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
    // Nếu Next.js app gọi API nội bộ sang backend container,
  // rewrites giúp proxy request mà không expose URL backend ra client.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        // Đây là internal Docker DNS: tên service trong docker-compose
        // sẽ được resolve thành IP của container đó.
        destination: `${process.env.BACKEND_URL}/api/:path*`,
      },
    ];
  },
  allowedDevOrigins: ["172.30.253.61"],
  /* config options here */
};

export default nextConfig;
