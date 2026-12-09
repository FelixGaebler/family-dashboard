import type { NextConfig } from "next";

// Static files only: the Go binary (server/) embeds and serves them. No Node on the device.
// trailingSlash: pages become dir/index.html, which Go's FileServer serves at /admin/ and /pair/.
const nextConfig: NextConfig = { output: "export", trailingSlash: true };

export default nextConfig;
