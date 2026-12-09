import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { logger } from '../config/logger.js';
import { seedDatabase } from './seedData.js';

async function start() {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await seedDatabase({ forceReset: true });

  const app = createApp();
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port, '127.0.0.1', () => {
    logger.info({ port }, 'E2E backend server listening with seeded MongoMemoryServer');
  });

  const shutdown = async () => {
    server.close(async () => {
      await mongoose.disconnect();
      await mongod.stop();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
