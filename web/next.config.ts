import type { NextConfig } from "next";

// Static files only: the Go binary (server/) embeds and serves them. No Node on the device.
const nextConfig: NextConfig = { output: "export" };

export default nextConfig;
