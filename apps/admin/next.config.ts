import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@garage/shared-types',
    '@garage/ui-tokens',
    '@garage/validation',
    '@garage/api-client',
  ],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
