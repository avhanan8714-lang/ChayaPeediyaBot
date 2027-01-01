const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const { loadConfig } = require('../config');
const { prepare, DuplicateMemberships, InvalidMemberships } = require('../models/prepare');
const Subscription = require('../models/Subscription');
const Log = require('../models/Log');
const { createApp } = require('../routes/api');
const { createMemberships } = require('../services/subscriptionService');
const { commands } = require('../commands');
const { start } = require('../index');

const guildId = '123456789012345678',
  second = '223456789012345678',
  roleId = '323456789012345678',
  discordId = String(BigInt(roleId) + 1n);
const identity = { discordId, roleId },
  input = { ...identity, durationDays: '2' };
const secret = () => randomBytes(32).toString('hex');
const key = secret(),
  other = secret();
const config = loadConfig({
  GUILD_ID: guildId,
  ROLE_IDS: roleId,
  BOT_TOKEN: secret(),
  API_SECRET: key,
  MONGO_URI: 'mongodb://127.0.0.1/demo',
  PUBLIC_ORIGINS: 'https://example.org',
  GUILDS_JSON: JSON.stringify([{ id: second, apiSecret: other, roleIds: [roleId] }]),
});
const client = {
  isReady: () => true,
  ws: { ping: 5 },
  guilds: {
    cache: new Map([
      [guildId, { available: true }],
      [second, { available: true }],
    ]),
  },
};
let db, server, base, now, fail, dbReady;
const changes = [];
const roles = {
  async check() {},
  async apply(sub) {
    if (fail) throw new Error('Injected failure');
    changes.push([sub.guildId, sub.active]);
    return true;
  },
};
const memberships = createMemberships(config.guilds, roles, () => now);
const services = {
  config,
  client,
  stats: { get: () => ({ members: 5, online: 3, voice: 1 }) },
  memberships,
  dbReady: () => dbReady,
};
before(async () => {
  db = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  await mongoose.connect(db.getUri('integration'));
  await prepare(guildId);
  server = createApp(services).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
beforeEach(async () => {
  now = Date.now();
  fail = false;
  dbReady = true;
  changes.length = 0;
  await Subscription.deleteMany({});
  await Log.deleteMany({});
});
after(async () => {
  server?.close();
  await mongoose.disconnect();
  await db?.stop();
});
async function request(path, body, authorization = key) {
  return fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization, 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}
const create = '/create-subscription',
  extend = '/extend-subscription',
  remove = '/remove-subscription';
test('startup backfills the primary guild only, preserves fields and creates a unique index', async () => {
  const raw = { ...identity, active: true, expiresAt: null, lifetime: true, oldField: 10 };
  await Subscription.collection.insertOne(raw);
  await Subscription.create({ ...identity, guildId: second, lifetime: true });
  assert.equal(await prepare(guildId), 1);
  assert.equal(await prepare(guildId), 0);
  const row = await Subscription.collection.findOne({ _id: raw._id });
  assert.equal(row.oldField, 10);
  assert.equal(row.guildId, guildId);
  assert.equal(await Subscription.countDocuments({ guildId: second }), 1);
  await assert.rejects(Subscription.create({ ...identity, guildId }), { code: 11000 });
});
test('ambiguous legacy expiries fail before backfill', async () => {
  await Subscription.collection.insertOne({
    ...identity,
    active: true,
    lifetime: false,
    expiresAt: null,
  });
  await assert.rejects(prepare(guildId), InvalidMemberships);
  assert.equal(await Subscription.countDocuments({ guildId: null }), 1);
});
test('duplicate upgrade fails before writing any legacy record', async () => {
  await Subscription.collection.insertOne({ ...identity });
  await Subscription.create({ ...identity, guildId });
  await assert.rejects(prepare(guildId), DuplicateMemberships);
  assert.equal(await Subscription.countDocuments({ guildId: null }), 1);
});
test('public health, readiness, cache, CORS, dashboard and security headers', async () => {
  assert.equal(await (await fetch(base + '/health')).text(), 'OK');
  assert.equal((await fetch(base + '/ready')).status, 200);
  dbReady = false;
  assert.equal((await fetch(base + '/ready')).status, 503);
  const stats = await fetch(base + '/server-stats', { headers: { Origin: 'https://example.org' } });
  assert.equal(stats.headers.get('access-control-allow-origin'), 'https://example.org');
  assert.equal((await stats.json()).members, 5);
  const options = await fetch(base + '/server-stats', {
    method: 'OPTIONS',
    headers: { Origin: 'https://example.org', 'Access-Control-Request-Method': 'GET' },
  });
  assert.equal(options.status, 204);
  const status = await fetch(base + '/bot-status', { headers: { Origin: 'https://example.com' } });
  assert.equal(status.headers.get('access-control-allow-origin'), null);
  assert.equal((await status.json()).latency, 5);
  const admin = await fetch(base + '/admin/');
  assert.match(admin.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(admin.headers.get('x-powered-by'), null);
  assert.match(await admin.text(), /Memberships/);
});
test('authorization is guild scoped with legacy and bearer formats', async () => {
  const prefix = '/api/guilds/' + second;
  assert.equal((await request(create, input, '')).status, 401);
  assert.equal((await request(prefix + create, input)).status, 401);
  assert.equal((await request('/api/guilds/unknown/summary')).status, 404);
  assert.equal((await request(prefix + create, input, 'Bearer ' + other)).status, 200);
  assert.equal((await request(create, input)).status, 200);
  assert.equal((await Subscription.find()).length, 2);
  assert.equal((await request(remove, identity)).status, 200);
  assert.equal((await Subscription.findOne({ guildId: second })).active, true);
  assert.equal((await (await request(prefix + '/summary', undefined, other)).json()).active, 1);
  assert.equal((await request(extend, { ...identity, extraDays: 1 })).status, 404);
  const mine = commands.find((c) => c.data.name === 'chaya-membership');
  assert.match(await mine.run({ guildId, user: { id: discordId } }), /No current/);
  assert.match(await mine.run({ guildId: second, user: { id: discordId } }), /R>/);
});
test('malformed JSON, operator objects, extra keys, partial numbers and invalid targets never write', async () => {
  for (const body of [
    '{',
    {},
    { ...input, discordId: { $gt: '' } },
    { ...input, roleId: 'abc' },
    { ...input, active: true },
    { ...input, durationDays: '3foo' },
    { ...input, durationDays: 0 },
    { ...input, lifetime: 'true' },
  ]) {
    assert.equal((await request(create, body)).status, 400);
  }
  assert.equal((await request(create, { ...input, roleId: second })).status, 403);
  assert.equal((await request(create, { ...input, more: 'a'.repeat(9000) })).status, 413);
  assert.equal((await request(extend, { ...identity, extraDays: -1 })).status, 400);
  assert.equal((await request(remove, identity)).status, 404);
  assert.equal(await Subscription.countDocuments(), 0);
  assert.equal(changes.length, 0);
});
test('concurrent extensions serialize, expired renewal starts now, lifetime stays permanent', async () => {
  const sub = await memberships.mutate('create', guildId, input);
  await Promise.all(
    Array.from({ length: 4 }, () =>
      memberships.mutate('extend', guildId, { ...identity, extraDays: 1 }),
    ),
  );
  assert.equal((await Subscription.findById(sub.id)).expiresAt.getTime(), now + 6 * 86400000);
  now += 10 * 86400000;
  const renewed = await memberships.mutate('extend', guildId, { ...identity, extraDays: 2 });
  assert.equal(renewed.expiresAt.getTime(), now + 2 * 86400000);
  await memberships.mutate('create', guildId, { ...identity, lifetime: true });
  assert.equal(
    (await memberships.mutate('extend', guildId, { ...identity, extraDays: 4 })).expiresAt,
    null,
  );
  assert.equal(await Subscription.countDocuments(), 1);
});
test('failed grant and revoke are durable, retry after restart, and never grant expired memberships', async () => {
  fail = true;
  assert.equal((await request(create, input)).status, 202);
  assert.equal((await Subscription.findOne()).pending, true);
  fail = false;
  const restarted = createMemberships(config.guilds, roles, () => now);
  assert.equal((await restarted.sweep(guildId)).repaired, 1);
  now += 2 * 86400000;
  fail = true;
  const result = await restarted.sweep(guildId, { full: true });
  assert.equal(result.expired, 1);
  assert.equal(result.pending, 1);
  assert.equal((await Subscription.findOne()).active, false);
  fail = false;
  await restarted.sweep(guildId);
  assert.deepEqual(changes, [
    [guildId, true],
    [guildId, false],
  ]);
  assert.equal((await Subscription.findOne()).pending, false);
  assert.equal((await restarted.sweep(guildId)).synced, 0);
  assert.equal(await Log.countDocuments({ action: 'SUBSCRIPTION_EXPIRED' }), 1);
});
test('manual sync reports partial failures and limits repeated requests', async () => {
  await request(create, input);
  fail = true;
  const sync = '/sync-memberships';
  const response = await request(sync, {});
  assert.equal((await response.json()).result.pending, 1);
  for (let n = 0; n < 2; n++) assert.equal((await request(sync, {})).status, 200);
  assert.equal((await request(sync, {})).status, 429);
});
test('internal errors return a fixed message', async (t) => {
  t.mock.method(roles, 'check', async () => {
    throw new Error(key);
  });
  const response = await request(create, input);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Internal service error' });
});
test('real application lifecycle connects and shuts down with Discord login stubbed', async (t) => {
  const { Client } = require('discord.js');
  t.mock.method(Client.prototype, 'login', async () => {});
  await mongoose.disconnect();
  const stop = await start({ ...config, port: 0, uri: db.getUri('startup') });
  await stop();
  assert.equal(mongoose.connection.readyState, 0);
  await mongoose.connect(db.getUri('integration'));
});
