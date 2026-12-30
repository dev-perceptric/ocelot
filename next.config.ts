import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // The résumé builder reads its font files at run time (src/lib/resumeFonts.ts), the docs their words (src/lib/apiDocs/content.ts),
  // and the sitemap the blog's posts (src/lib/blog.ts).
  outputFileTracingIncludes: { "/app/resumes/**": ["./assets/fonts/**"], "/docs/**": ["./content/api-docs/**"], "/sitemap/**": ["./content/blog/**"], "/blog/**": ["./content/blog/**"] },
  async redirects() {
    return [
      { source: "/docs", destination: "/docs/api", permanent: false },
      // The testers' short guide, from before the docs.
      { source: "/data/account/start", destination: "/docs/api/quickstart", permanent: true },
    ];
  },
  async rewrites() {
    return [{ source: "/docs/api/:slug([a-z-]+)\\.md", destination: "/docs/api/text/:slug" }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      // The résumé viewer on an applicant's page frames this route, from this site only (docs/m10-hiring.md, part 3).
      { source: "/employer/applicants/:id/resume", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] },
      // Private areas stay out of search engines.
      { source: "/app/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/employer/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};

export default nextConfig;
