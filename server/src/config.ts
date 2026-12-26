import dotenv from 'dotenv';
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

const rawCorsOrigin = process.env.CORS_ORIGIN?.trim() || '';
const corsOrigins = rawCorsOrigin
  ? rawCorsOrigin
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : [];

if (isProduction) {
  if (corsOrigins.length === 0 || corsOrigins.includes('*')) {
    throw new Error(
      '[Config] FATAL: In production, CORS_ORIGIN must be set to explicit origin(s) and must never include "*".'
    );
  }
}

const effectiveCorsOrigins =
  corsOrigins.length > 0
    ? corsOrigins
    : ['http://localhost:3000', 'http://127.0.0.1:3000'];

const parsedPort = parseInt(process.env.PORT || '4000', 10);
if (Number.isNaN(parsedPort) || parsedPort <= 0 || parsedPort > 65535) {
  throw new Error(`[Config] FATAL: Invalid PORT "${process.env.PORT}".`);
}

const parsedInterval = parseInt(process.env.STATION_ADVANCE_INTERVAL_MS || '120000', 10);
const parsedProxyHops = parseInt(process.env.TRUSTED_PROXY_HOPS || (isProduction ? '1' : '0'), 10);

export const CONFIG = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_PRODUCTION: isProduction,
  PORT: parsedPort,
  CORS_ORIGINS: effectiveCorsOrigins,
  CORS_ORIGIN: effectiveCorsOrigins.join(','),
  ENABLE_DEV_TOOLS: !isProduction && process.env.ENABLE_DEV_TOOLS === 'true',
  ADMIN_TOKEN: process.env.ADMIN_TOKEN?.trim() || undefined,
  TRUSTED_PROXY_HOPS: Number.isNaN(parsedProxyHops) || parsedProxyHops < 0 ? 0 : parsedProxyHops,
  STATION_ADVANCE_INTERVAL_MS:
    Number.isNaN(parsedInterval) || parsedInterval < 5000 ? 120000 : parsedInterval,
  RESYNC_INTERVAL_MS: 30000,
  MAX_MESSAGE_LENGTH: 300,
  RATE_LIMIT_MAX_MESSAGES: 5,
  RATE_LIMIT_WINDOW_MS: 10000,
  RATE_LIMIT_REQUESTS_MAX: 3,
  RATE_LIMIT_REQUESTS_WINDOW_MS: 60000,
  RATE_LIMIT_JOINS_MAX: 10,
  RATE_LIMIT_JOINS_WINDOW_MS: 60000,
};
