import type { NextConfig } from "next";

const cloud = process.env.CLOUDINARY_CLOUD_NAME;
const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const privateHeaders = [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Frame-Options", value: "DENY" },
    ];
    return [
      { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }] },
      { source: "/admin/:path*", headers: privateHeaders },
      { source: "/api/admin/:path*", headers: privateHeaders },
      { source: "/api/auth/:path*", headers: privateHeaders },
    ];
  },
  images: { remotePatterns: cloud && /^[a-z0-9_-]{1,64}$/i.test(cloud) ? [{
    protocol: "https", hostname: "res.cloudinary.com", pathname: `/${cloud}/image/upload/**`,
  }] : [] },
};
export default config;
