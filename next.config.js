/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // ESLint is not installed: its toolchain pulled in packages flagged by the
  // host's vulnerability scanner. TypeScript still type-checks every build.
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Image remote patterns for any external images
  images: {
    remotePatterns: [
      { hostname: 'images.unsplash.com' },
    ],
  },
  // Optimize font loading with next/font when needed
  // Keep Google Fonts in HTML for design fidelity
  // Static images, video, and fonts in /public rarely change. Let browsers
  // reuse them for a week, then revalidate in the background.
  async headers() {
    // Search and AI indexing stays off until ALLOW_INDEXING=true (see
    // lib/seo.ts). The header also covers files the noindex meta tag cannot,
    // such as images, the sitemap and llms.txt. Fixed at build time.
    const indexingAllowed =
      process.env.ALLOW_INDEXING?.trim().toLowerCase() === 'true';

    return [
      {
        source: '/assets/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=604800, stale-while-revalidate=86400',
          },
        ],
      },
      ...(indexingAllowed
        ? []
        : [
            {
              source: '/:path*',
              headers: [
                {
                  key: 'X-Robots-Tag',
                  value: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
                },
              ],
            },
          ]),
    ];
  },
  async rewrites() {
    return [
      {
        source: '/case-study.html',
        destination: '/case-study',
      },
    ];
  },
};

module.exports = nextConfig;
