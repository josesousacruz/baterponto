import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BaterPonto',
    short_name: 'BaterPonto',
    description: 'Controle de ponto pessoal',
    start_url: '/hoje',
    display: 'standalone',
    background_color: '#170d2b',
    theme_color: '#3b2273',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  }
}
