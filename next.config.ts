import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
    turbopackPluginRuntimeStrategy: "workerThreads",
    optimizePackageImports: ["lucide-react"],
  } as any,
};

export default nextConfig;
