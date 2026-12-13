/** @type {import('next').NextConfig} */
const apiBaseUrl = (process.env.API_BASE_URL || 'http://localhost:3001/api').replace(/\/$/, '');

const nextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiBaseUrl}/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
