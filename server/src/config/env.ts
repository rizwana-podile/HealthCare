import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEV_ACCESS_DEFAULT = 'dev_access_secret_change_in_production_32chars';
const DEV_REFRESH_DEFAULT = 'dev_refresh_secret_change_in_production_32chars';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/healthcare_hms',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || DEV_ACCESS_DEFAULT,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || DEV_REFRESH_DEFAULT,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 300),
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX || 50),
  uploadDir: path.resolve(__dirname, '../../', process.env.UPLOAD_DIR || 'uploads'),
  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB || 10),
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'CarePulse Medical Center <no-reply@carepulse.local>',
  telemedicineProvider: process.env.TELEMEDICINE_PROVIDER || 'jitsi',
  telemedicineBaseUrl: process.env.TELEMEDICINE_BASE_URL || 'https://meet.jit.si',
  telemedicineApiKey: process.env.TELEMEDICINE_API_KEY || '',
  paymentGatewayProvider: process.env.PAYMENT_GATEWAY_PROVIDER || 'sandbox',
  paymentGatewayKey: process.env.PAYMENT_GATEWAY_KEY || '',
  paymentGatewaySecret: process.env.PAYMENT_GATEWAY_SECRET || '',
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || '',
};

if (env.nodeEnv === 'production') {
  if (
    env.jwtAccessSecret === DEV_ACCESS_DEFAULT ||
    env.jwtRefreshSecret === DEV_REFRESH_DEFAULT ||
    env.jwtAccessSecret.length < 32 ||
    env.jwtRefreshSecret.length < 32
  ) {
    throw new Error(
      'Production security error: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set to unique secrets of at least 32 characters.',
    );
  }
}
