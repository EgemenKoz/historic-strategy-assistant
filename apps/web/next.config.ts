import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Do not let `next dev` write an AGENTS.md into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
