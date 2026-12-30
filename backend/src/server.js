'use strict';

const http = require('http');
const app = require('./app');
const { env, validateEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { initSocket } = require('./services/socketService');

async function startServer() {
  validateEnv();
  await connectDB(env.mongoUri);
  console.log('MongoDB connected successfully.');

  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`HazardAlert API running on http://localhost:${env.port}`);
    console.log(`Swagger docs available at http://localhost:${env.port}/api/docs`);
  });

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}. Closing server gracefully...`);
    httpServer.close(async () => {
      await disconnectDB();
      console.log('Shutdown complete.');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
