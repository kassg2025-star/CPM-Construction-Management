import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  serverExternalPackages: [
    "@prisma/client",
    "@prisma/extension-accelerate",
    ".prisma/client",
    "bcryptjs",
    "jsonwebtoken",
  ],
};

export default nextConfig;
