import type { NextConfig } from "next";
const config: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/bvtfk8xc/**",
      },
    ],
  },
  devIndicators: false,
};
export default config;
