import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // The résumé builder reads its font files at run time (src/lib/resumeFonts.ts).
  outputFileTracingIncludes: { "/app/resumes/**": ["./assets/fonts/**"] },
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
