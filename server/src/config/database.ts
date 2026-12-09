import mongoose from 'mongoose';
import { logger } from './logger.js';
import { env } from './env.js';

export async function connectDatabase(uri?: string): Promise<typeof mongoose> {
  const targetUri = uri || env.mongodbUri;
  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    logger.info({ db: mongoose.connection.name }, 'MongoDB connected');
  });
  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error');
  });
  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  return mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 5000,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
