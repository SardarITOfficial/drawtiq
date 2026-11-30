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
      // Images uploaded in the admin.
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
    ],
    formats: ['image/avif', 'image/webp'],
    // Uploaded files have unique names, so optimized copies can be kept long.
    minimumCacheTTL: 2592000,
  },
  // Optimize font loading with next/font when needed
  // Keep Google Fonts in HTML for design fidelity
  // Static images, video, and fonts in /public rarely change. Let browsers
  // reuse them for a week, then revalidate in the background.
  async headers() {
    // Search and AI indexing is on unless ALLOW_INDEXING=false (see lib/seo.ts).
    // Fixed at build time. The admin, auth and API routes are never indexed.
    const indexingAllowed =
      process.env.ALLOW_INDEXING?.trim().toLowerCase() !== 'false';
    const noindex = [
      {
        key: 'X-Robots-Tag',
        value: 'noindex, nofollow, noarchive, nosnippet, noimageindex',
      },
    ];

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
        ? ['/admin/:path*', '/auth/:path*', '/api/:path*', '/mcp'].map((source) => ({ source, headers: noindex }))
        : [{ source: '/:path*', headers: noindex }]),
    ];
  },
  // The four built-in services keep their own addresses; their /services/<slug>
  // aliases are real permanent (308) redirects.
  async redirects() {
    return [
      // One address per page for search engines: www goes to the main domain.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.drawtiq.com' }],
        destination: 'https://drawtiq.com/:path*',
        permanent: true,
      },
      ...[
      ['ui-ux-design', '/service-ui-ux'],
      ['graphic-design', '/service-graphic-design'],
      ['motion-design', '/service-motion-design'],
      ['video-editing', '/service-video-editing'],
    ].map(([slug, destination]) => ({
      source: `/services/${slug}`,
      destination,
      permanent: true,
    })),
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
