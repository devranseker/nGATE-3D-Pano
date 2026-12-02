import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The 3D scene owns a WebGL context and timers; one mount per page keeps it simple.
  reactStrictMode: false,
};

export default nextConfig;
