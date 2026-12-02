import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  // Rotas antigas: notas e frequencia agora vivem em Disciplinas; o horario vive no Painel.
  async redirects() {
    return [
      { source: '/notas', destination: '/disciplinas', permanent: false },
      { source: '/frequencia', destination: '/disciplinas', permanent: false },
      { source: '/horario', destination: '/', permanent: false },
    ];
  },
};

export default config;
