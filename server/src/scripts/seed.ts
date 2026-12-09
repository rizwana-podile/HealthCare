import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import { seedDatabase } from './seedData.js';

async function run() {
  const forceReset = process.argv.includes('--reset');
  try {
    await connectDatabase();
    const result = await seedDatabase({ forceReset });
    logger.info(result, 'Seed completed');
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Seed failed');
    await disconnectDatabase();
    process.exit(1);
  }
}

run();
