/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-contained build for Node hosting (GoDaddy Node.js / cPanel "Setup Node.js App", a VPS, etc.)
  output: "standalone",
  distDir: process.env.NEXT_DIST_DIR || ".next", // the tests build into their own folder
  env: { MAX_UPLOAD_MB: process.env.VERCEL ? "4" : "20" },
  experimental: {
    serverActions: { bodySizeLimit: "21mb" },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
