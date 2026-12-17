/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Run `npm run typecheck` for full type checking; builds are not blocked by type or lint noise.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};
export default nextConfig;
