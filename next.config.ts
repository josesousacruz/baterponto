import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  webpack: (config, { dev }) => {
    if (dev) {
      // .remember/, logs/ e tmp/ recebem escritas periódicas de ferramentas externas;
      // sem ignorá-las o Fast Refresh entra em loop infinito.
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ['**/node_modules/**', '**/.git/**', '**/.remember/**', '**/logs/**', '**/tmp/**'],
      }
    }
    return config
  },
}

export default nextConfig
