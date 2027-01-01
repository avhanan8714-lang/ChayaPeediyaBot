// Local-only sandbox. Never load user credentials or connect to an existing database.
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const express = require('express');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const { createApp } = require('../routes/api');
const { createActivity } = require('../services/activity');
const { createSettings } = require('../services/settings');
const { prepare } = require('../models/prepare');
const { Daily } = require('../models/Community');
const Subscription = require('../models/Subscription');

async function demo(port = 0) {
  const id = '123456789012345678',
    roleId = '234567890123456789';
  const secret = () => randomBytes(32).toString('hex');
  const guild = {
    id,
    roleIds: [roleId],
    adminSecret: secret(),
    apiSecret: secret(),
    welcomeChannelId: '345678901234567890',
  };
  const config = { guilds: new Map([[id, guild]]), primary: id, origins: [], commands: true };
  const db = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  await mongoose.connect(db.getUri('demo'));
  const settings = createSettings(config);
  await Promise.all([prepare(id), settings.init()]);
  await settings.save(id, {
    revision: 0,
    modules: {
      ...settings.get(id),
      messageXp: true,
      achievements: true,
      analytics: true,
      cards: true,
    },
  });
  await Subscription.insertMany(
    Array.from({ length: 84 }, (_, n) => ({
      guildId: id,
      discordId: String(BigInt(id) + BigInt(n + 1)),
      roleId,
      lifetime: true,
      pending: n < 2,
    })),
  );
  const today = Math.floor(Date.now() / 86400000) * 86400000;
  await Daily.insertMany(
    [320, 510, 406, 610, 765, 425, 345, 554, 613, 832, 562, 730, 948, 690].map((messages, i) => ({
      guildId: id,
      date: new Date(today - (13 - i) * 86400000),
      messages,
      minutes: Math.round(messages * 0.65),
      joins: 5 + (i % 7),
      leaves: i % 3,
    })),
  );
  const client = {
    isReady: () => true,
    ws: { ping: 12 },
    guilds: {
      cache: new Map([
        [
          id,
          {
            available: true,
            name: 'The Tea House',
            commands: { fetch: async () => [], create: async () => {} },
          },
        ],
      ]),
    },
  };
  const services = {
    client,
    config,
    settings,
    activity: createActivity(settings),
    stats: { get: () => ({ members: 1248, online: 237, voice: 19 }) },
    memberships: {
      async sweep() {
        const result = await Subscription.updateMany(
          { guildId: id, pending: true },
          { $set: { pending: false } },
        );
        return { synced: 84, repaired: result.modifiedCount, pending: 0, failed: 0, expired: 0 };
      },
    },
  };
  const app = express();
  let url;
  app.use((req, res, next) => {
    if ('http://' + req.headers.host !== url || (req.headers.origin && req.headers.origin !== url))
      return res.sendStatus(403);
    if (req.path === '/') return res.redirect('/admin/?demo');
    if (req.get('authorization') === 'Bearer demo')
      req.headers.authorization = 'Bearer ' + guild.adminSecret;
    next();
  });
  app.use(createApp(services));
  const server = app.listen(port, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port;
  return {
    url,
    async stop() {
      await new Promise((resolve) => server.close(resolve));
      await mongoose.disconnect();
      await db.stop();
    },
  };
}
if (require.main === module)
  demo(3100)
    .then(({ url, stop }) => {
      console.log('Synthetic data only. Open ' + url + ' and press Ctrl+C to stop.');
      process.once('SIGINT', stop);
      process.once('SIGTERM', stop);
    })
    .catch(() => {
      console.error('Demo unavailable. Check port 3100 and the MongoDB test binary.');
      process.exit(1);
    });
module.exports = { demo };
