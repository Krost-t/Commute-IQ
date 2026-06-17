import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',

  vbb: {
    baseUrl: process.env.VBB_BASE_URL ?? 'https://v6.vbb.transport.rest',
  },

  openMeteo: {
    baseUrl: 'https://api.open-meteo.com/v1',
  },

  openRouteService: {
    baseUrl: 'https://api.openrouteservice.org',
    apiKey: process.env.ORS_API_KEY ?? '',
  },
} as const;
