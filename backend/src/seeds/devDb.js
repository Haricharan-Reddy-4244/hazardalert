'use strict';

/**
 * Local Development MongoDB Runner
 *
 * Starts a REAL local MongoDB (mongod) instance via mongodb-memory-server with
 * WiredTiger persistence in `backend/.local-mongo/` on port 27017 so developers
 * without a system MongoDB install or Atlas cluster can run HazardAlert locally
 * with full Mongoose schemas, 2dsphere indexes, and persistent data.
 *
 * For production (Render/Vercel), always use MongoDB Atlas (set MONGODB_URI).
 */
const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const dbPath = path.resolve(__dirname, '..', '..', '.local-mongo');
const port = Number(process.env.LOCAL_MONGO_PORT) || 27017;

async function main() {
  fs.mkdirSync(dbPath, { recursive: true });

  const server = await MongoMemoryServer.create({
    instance: {
      dbPath,
      port,
      storageEngine: 'wiredTiger',
      dbName: 'hazardalert'
    }
  });

  console.log(`Local persistent MongoDB running at ${server.getUri()}hazardalert`);
  console.log(`Data directory: ${dbPath}`);
  console.log('Press Ctrl+C to stop cleanly.');

  const shutdown = async () => {
    console.log('\nStopping local MongoDB...');
    await server.stop({ doCleanup: false });
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start local MongoDB:', err.message);
  process.exit(1);
});
