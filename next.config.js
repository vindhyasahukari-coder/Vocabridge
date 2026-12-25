/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: process.env.STATIC_EXPORT === "true" ? "export" : undefined,
  env: {
    NEXT_PUBLIC_STATIC_EXPORT: process.env.STATIC_EXPORT === "true" ? "true" : "",
  },
  images: {
    unoptimized: true,
  },
  experimental: {},
};

module.exports = nextConfig;
