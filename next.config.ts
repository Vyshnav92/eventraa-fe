import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // project lives on a Windows drive under WSL (/mnt/d), where file-change events don't arrive; poll instead
  webpack: (config, { dev }) => {
    if (dev) config.watchOptions = { poll: 1000, aggregateTimeout: 300, ignored: /node_modules/ };
    return config;
  },
};

export default nextConfig;
