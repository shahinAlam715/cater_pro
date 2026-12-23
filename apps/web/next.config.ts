import type { NextConfig } from "next";

/**
 * `API_PROXY_TARGET` (Vercel production only, unset locally) turns every
 * browser call to `/api/*` into a same-origin request that this server
 * proxies to the Express API. Same-origin matters: the API lives on a
 * different `*.vercel.app` site, and cross-site requests never carry the
 * Better Auth session cookie (SameSite=Lax), so direct cross-origin calls
 * would silently lose the session. Local dev keeps the old direct
 * cross-origin flow (localhost:3000 -> localhost:4000 is same-site).
 *
 * The array form runs AFTER the filesystem, so the app's own
 * `app/api/upload/route.ts` still wins over this catch-all.
 */
const apiProxyTarget = process.env.API_PROXY_TARGET;

const nextConfig: NextConfig = {
  rewrites: async () =>
    apiProxyTarget
      ? [{ source: "/api/:path*", destination: `${apiProxyTarget}/api/:path*` }]
      : [],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
        pathname: "/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
