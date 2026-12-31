/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export enables classic Firebase Hosting + PR preview channels out of the box.
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  reactStrictMode: true,
};

export default nextConfig;
