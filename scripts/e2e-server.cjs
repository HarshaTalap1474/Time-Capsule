// Only the browser tests use these fixtures and this disposable database.
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../server/src/app');
const Capsule = require('../server/src/models/Capsule');

async function main() {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Capsule.create([
    {
      title: 'A few things I hope you remember',
      message:
        'You do not need to have it all figured out.\n\nKeep showing up. Keep making things. Remember the people who made the ordinary days feel special.\n\nI hope you are proud of how far you have come.',
      unlockDate: new Date(Date.now() - 86400000),
    },
    {
      title: 'For the days you need a little courage',
      message: 'You have done difficult things before. Take the first small step.',
      unlockDate: new Date(Date.now() + 604800000),
    },
    {
      title: 'A promise to my future self',
      message: 'Make more room for the things that make you feel alive.',
      unlockDate: new Date(Date.now() + 2592000000),
    },
  ]);
  const server = app.listen(4173, '127.0.0.1');
  const shutdown = () =>
    server.close(async () => {
      await mongoose.disconnect();
      await mongo.stop();
      process.exit(0);
    });
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
