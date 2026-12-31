import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: process.env.NEXT_OUTPUT_STANDALONE === "1" ? "standalone" : undefined,
  serverExternalPackages: ["jszip", "mammoth"],
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
