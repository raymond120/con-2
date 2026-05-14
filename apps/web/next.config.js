const createNextIntlPlugin = require("next-intl/plugin");

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  transpilePackages: ["@conserige/shared"],
  experimental: {
    typedRoutes: false,
  },
};

module.exports = withNextIntl(nextConfig);
