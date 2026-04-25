/** @type {import('next').NextConfig} */
const nextConfig = {
  // Prevent webpack from trying to bundle Puppeteer for the browser
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        child_process: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },
};

export default nextConfig;
