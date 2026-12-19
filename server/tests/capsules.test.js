const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const Capsule = require('../src/models/Capsule');

let mongo;
const validInput = () => ({
  title: 'A little reminder',
  message: 'Keep making things.',
  unlockDate: new Date(Date.now() + 60000).toISOString(),
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  // Explicit OS adapter avoids the MongoDB driver's dynamic-import issue in Jest (NODE-7832).
  await mongoose.connect(mongo.getUri(), {
    serverSelectionTimeoutMS: 10000,
    runtimeAdapters: { os: require('node:os') },
  });
});
afterEach(async () => {
  jest.restoreAllMocks();
  if (mongoose.connection.readyState === 1) await Capsule.deleteMany({});
});
afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test('creates a capsule, persists its message, and returns metadata only', async () => {
  const input = { ...validInput(), title: '  A little reminder  ' };
  const response = await request(app).post('/api/capsules').send(input).expect(201);
  expect(response.body).toMatchObject({ title: 'A little reminder', isLocked: true });
  expect(response.body).not.toHaveProperty('message');
  const saved = await Capsule.findById(response.body._id).select('+message');
  expect(saved.message).toBe(input.message);
});

test.each([
  ['title', ''],
  ['title', '   '],
  ['title', 'x'.repeat(101)],
  ['title', 42],
  ['message', ''],
  ['message', '   '],
  ['message', 'x'.repeat(1001)],
  ['message', {}],
  ['unlockDate', 'not-a-date'],
  ['unlockDate', '2020-01-01T00:00:00Z'],
  ['unlockDate', null],
  ['unlockDate', '2099-01-01T12:00'],
  ['unlockDate', '2099-02-31T12:00:00Z'],
  ['unlockDate', '2099-01-01T24:00:00Z'],
])('rejects invalid %s (%j)', async (field, value) => {
  const response = await request(app)
    .post('/api/capsules')
    .send({ ...validInput(), [field]: value })
    .expect(400);
  expect(response.body.error.fields[field]).toBeTruthy();
  expect(await Capsule.countDocuments()).toBe(0);
});

test('rejects missing fields and malformed JSON', async () => {
  const missing = await request(app).post('/api/capsules').send({}).expect(400);
  expect(Object.keys(missing.body.error.fields)).toEqual(['title', 'message', 'unlockDate']);
  const malformed = await request(app)
    .post('/api/capsules')
    .set('Content-Type', 'application/json')
    .send('{broken')
    .expect(400);
  expect(malformed.body.error.message).toMatch(/valid JSON/);
});

test('accepts the title and message length boundaries', async () => {
  await request(app)
    .post('/api/capsules')
    .send({ ...validInput(), title: 'x'.repeat(100), message: 'x'.repeat(1000) })
    .expect(201);
});

test('locked detail is 403 and never contains the message', async () => {
  const capsule = await Capsule.create(validInput());
  const response = await request(app).get(`/api/capsules/${capsule.id}`).expect(403);
  expect(response.body.error.message).toMatch(/still locked/);
  expect(JSON.stringify(response.body)).not.toContain(capsule.message);
  expect(response.headers['cache-control']).toBe('no-store');
});

test('an unlocked capsule returns its message', async () => {
  const capsule = await Capsule.create({
    ...validInput(),
    unlockDate: new Date(Date.now() - 1000),
  });
  const response = await request(app).get(`/api/capsules/${capsule.id}`).expect(200);
  expect(response.body).toMatchObject({ isLocked: false, message: capsule.message });
});

test('the same capsule unlocks at the exact server-time boundary', async () => {
  const unlockDate = new Date(Date.now() + 60000);
  const capsule = await Capsule.create({ ...validInput(), unlockDate });
  const clock = jest.spyOn(Date, 'now').mockReturnValue(unlockDate.getTime() - 1);
  await request(app).get(`/api/capsules/${capsule.id}`).expect(403);
  clock.mockReturnValue(unlockDate.getTime());
  const response = await request(app).get(`/api/capsules/${capsule.id}`).expect(200);
  expect(response.body.message).toBe(capsule.message);
});

test('lists lock states without any message, including unlocked messages', async () => {
  await Capsule.create([
    validInput(),
    { ...validInput(), unlockDate: new Date(Date.now() - 1000) },
  ]);
  const response = await request(app).get('/api/capsules').expect(200);
  expect(response.body).toHaveLength(2);
  expect(response.body.map((item) => item.isLocked).sort()).toEqual([false, true]);
  response.body.forEach((item) =>
    expect(Object.keys(item).sort()).toEqual(['_id', 'isLocked', 'title', 'unlockDate']),
  );
});

test.each(['not-an-id', '507f1f77bcf86cd799439011'])(
  'unknown ID %s returns 404 for get and delete',
  async (id) => {
    for (const method of ['get', 'delete']) {
      const response = await request(app)[method](`/api/capsules/${id}`).expect(404);
      expect(response.body.error.message).toBe('Capsule not found.');
    }
  },
);

test('unknown routes return a JSON 404', async () => {
  for (const url of ['/api/unknown', '/unknown']) {
    const response = await request(app).get(url).expect(404);
    expect(response.body.error.message).toBe('Route not found.');
  }
});

test('deletes a capsule and subsequent reads return 404', async () => {
  const capsule = await Capsule.create(validInput());
  await request(app).delete(`/api/capsules/${capsule.id}`).expect(204);
  await request(app).get(`/api/capsules/${capsule.id}`).expect(404);
});

test('unexpected database errors use the central handler without leaking details', async () => {
  jest.spyOn(Capsule, 'create').mockRejectedValue(new Error('private connection details'));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const response = await request(app).post('/api/capsules').send(validInput()).expect(500);
  expect(response.body.error.message).toBe('Something went wrong. Please try again.');
});
