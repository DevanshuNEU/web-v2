import type { NextConfig } from "next";
import path from "path";

/**
 * Every name a deep link may use for an app: the short names in
 * lib/deepLink.ts APP_ALIAS and the AppType names. A literal, because the
 * config loads before the app's path aliases resolve; a test keeps it in step.
 */
export const DEEP_LINK_APPS = [
  'about', 'about-me', 'projects', 'writing', 'resume', 'contact', 'terminal',
  'arcade', 'games', 'skills', 'skills-dashboard', 'activity', 'github-activity',
  'devai', 'dev-ai', 'settings', 'display-options', 'changelog', 'browser',
  'help', 'analytics',
];

/** Query keys that carry a deep link's item (lib/deepLink.ts parseDeepLink). */
const DEEP_LINK_ITEM_KEYS = ['item', 'post', 'project', 'game'];

const nextConfig: NextConfig = {
  // Tell Next.js the monorepo root so file tracing works correctly on Vercel
  outputFileTracingRoot: path.join(__dirname, ".."),

  eslint: {
    ignoreDuringBuilds: true,
  },

  // Next already rewrites lucide-react and recharts barrel imports to the
  // single icon or chart file; phosphor is not on its default list. Listing
  // it keeps one named icon from pulling the whole barrel into dev and build.
  experimental: {
    optimizePackageImports: ['@phosphor-icons/react'],
  },
  
  // Optimize images for better performance
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
  },

  // Enable compression for faster load times
  compress: true,
  
  // A deep link (/?app=projects&item=saar) renders app/open/[app]/[[...item]]:
  // the same desktop, with that window's title and preview card. The address
  // bar keeps the /?app= URL. Unknown apps fall through to the plain home page.
  async rewrites() {
    const app = { type: 'query' as const, key: 'app', value: `(?<app>${DEEP_LINK_APPS.join('|')})` };
    return {
      beforeFiles: [
        ...DEEP_LINK_ITEM_KEYS.map(key => ({
          source: '/',
          has: [app, { type: 'query' as const, key, value: '(?<item>[a-z0-9][a-z0-9-]*)' }],
          destination: '/open/:app/:item',
        })),
        { source: '/', has: [app], destination: '/open/:app' },
      ],
      afterFiles: [],
      fallback: [],
    };
  },

  // Headers for security and caching optimization
  async headers() {
    return [
      {
        // Cache static assets aggressively
        source: '/:all*(svg|jpg|png|webp|avif|ico|css|js)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      // Baseline security headers for all routes
      // NOTE: Content-Security-Policy is intentionally deferred. A strict CSP
      // risks breaking framer-motion, PostHog analytics, inline JSON-LD, and
      // Next.js inline runtime; adding it the night before launch is too risky.
      // Revisit CSP post-launch with proper testing.
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
