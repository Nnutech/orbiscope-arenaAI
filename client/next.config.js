/** @type {import('next').NextConfig} */
const apiBaseUrl = 'https://orbiscope-arenaai-1.onrender.com/api';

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
