const { app } = require('./src/app');
const { config } = require('./src/config/env');

const server = app.listen(config.port, () => {
  console.log(
    `[map-my-money] Server running on port ${config.port} (${config.nodeEnv}) using "${config.placesProvider}" provider`
  );
});

function shutdown(signal) {
  console.log(`[map-my-money] Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log('[map-my-money] HTTP server closed.');
    process.exit(0);
  });

  setTimeout(() => {
    console.error('[map-my-money] Forced shutdown after timeout.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
