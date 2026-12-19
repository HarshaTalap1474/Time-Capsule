const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });
const mongoose = require('mongoose');
const app = require('./app');

async function start() {
  if (!process.env.MONGODB_URI)
    throw new Error(
      'MONGODB_URI is required. Copy server/.env.example to server/.env and configure it.',
    );
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const server = app.listen(process.env.PORT || 5000, () => {
    console.log(`Time Capsule API listening on port ${process.env.PORT || 5000}`);
  });
  const shutdown = () =>
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error(`Unable to start: ${error.message}`);
  process.exit(1);
});
