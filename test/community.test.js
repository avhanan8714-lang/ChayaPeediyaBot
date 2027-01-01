const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once, EventEmitter } = require('node:events');
const { parseEnv } = require('node:util');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const mongoose = require('mongoose');
const { Events, ChannelType } = require('discord.js');
const { loadConfig } = require('../config');
const { generate } = require('../scripts/setup');
const { createSettings } = require('../services/settings');
const { createRooms } = require('../services/rooms');
const { createActivity, badges } = require('../services/activity');
const { createApp } = require('../routes/api');
const { Profile, Daily, Room } = require('../models/Community');
const Config = require('../models/Config');
const { welcome, bindEvents } = require('../events');
const { commands, handleCommand } = require('../commands');
const { prepare } = require('../models/prepare');
const Subscription = require('../models/Subscription');
const { renderCard } = require('../services/card');
const id = '123456789012345678',
  second = '223456789012345678',
  role = '323456789012345678',
  lobby = '423456789012345678';
const key = () => randomBytes(32).toString('hex');
const env = parseEnv(generate({ id, roles: role, uri: 'mongodb://localhost/test', token: key() }));
const admin = env.ADMIN_SECRET;
const config = loadConfig({
  ...env,
  GUILDS_JSON: JSON.stringify([
    { id: second, roleIds: [role], apiSecret: key(), adminSecret: key() },
  ]),
});
const settings = createSettings(config);
let now = Date.now(),
  db,
  server,
  url;
const activity = createActivity(settings, () => now);
const rooms = createRooms(settings);
const registered = [],
  removed = [];
const guild = {
  id,
  available: true,
  name: 'Test',
  commands: {
    fetch: async () => [
      { name: 'chaya-timeout', type: 1, id: 'timeout' },
      { name: 'other', type: 1, id: 'external' },
    ],
    create: async (data) => registered.push(data.name),
    delete: async (cmd) => removed.push(cmd),
  },
  channels: { cache: new Map() },
};
const client = Object.assign(new EventEmitter(), {
  isReady: () => true,
  guilds: { cache: new Map([[id, guild]]) },
});
const services = {
  config,
  settings,
  activity,
  rooms,
  client,
  memberships: { sweep: async () => ({}) },
};
before(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri('community'));
  await Promise.all([settings.init(), Profile.init(), Daily.init(), Room.init()]);
  server = createApp(services).listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  server?.close();
  await mongoose.disconnect();
  await db?.stop();
});
function call(path, body, token = admin) {
  return fetch(url + path, {
    method: body ? (path.endsWith('settings') ? 'PUT' : 'POST') : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
test('guided setup generates distinct keys, accepts quoted URI and rejects injected lines', () => {
  assert.notEqual(env.API_SECRET, admin);
  assert.equal(env.MONGO_URI, 'mongodb://localhost/test');
  assert.throws(() => generate({ id, roles: role, uri: 'x\ny', token: key() }));
  assert.throws(() => loadConfig({ ...env, ADMIN_SECRET: env.API_SECRET }));
});
test('rehearse a mixed 600-row upgrade, check all fields and restore a synthetic snapshot', async () => {
  const records = Array.from({ length: 600 }, (_, i) => ({
    discordId: String(BigInt(id) + BigInt(i)),
    roleId: role,
    createdAt: new Date(2025, 0, 1),
    active: i % 3 !== 0,
    lifetime: i % 2 === 0,
    expiresAt: i % 2 === 0 ? null : new Date(2030, 0, 1),
    ...(i % 4 === 0 ? { guildId: second } : {}),
    memo: 'legacy-' + i,
  }));
  await Subscription.collection.insertMany(records);
  const original = await Subscription.collection.find().sort({ memo: 1 }).toArray();
  assert.equal(await prepare(id), 450);
  assert.equal(await prepare(id), 0);
  const upgraded = await Subscription.collection.find().sort({ memo: 1 }).toArray();
  assert.deepEqual(
    upgraded,
    original.map((r) => ({ guildId: id, ...r })),
  );
  const rollback = mongoose.connection.db.collection('restored_snapshot');
  await rollback.insertMany(original);
  assert.deepEqual(await rollback.find().sort({ memo: 1 }).toArray(), original);
});
test('settings are administrator-only, versioned, preserved on restart and scoped by guild', async () => {
  assert.equal((await call('/settings', undefined, env.API_SECRET)).status, 403);
  assert.equal((await call('/api/guilds/' + second + '/settings')).status, 401);
  const saved = await (await call('/settings')).json();
  assert.equal(saved.modules.analytics, false);
  assert.equal((await call('/settings', { ...saved, apiSecret: 'bad' })).status, 400);
  assert.equal(
    (await call('/settings', { revision: 0, modules: { ...saved.modules, temporaryVoice: true } }))
      .status,
    400,
  );
  await Config.create({ guildId: id, settings: { old: 'preserve' } });
  Object.assign(saved.modules, {
    memberships: false,
    publicStats: false,
    temporaryVoice: true,
    lobbyId: lobby,
    messageXp: true,
    voiceXp: true,
    achievements: true,
    analytics: true,
    statsCommand: true,
  });
  const response = await call('/settings', saved);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).revision, 1);
  assert(registered.includes('chaya-rank'));
  assert.deepEqual(removed, ['timeout']);
  assert.equal((await call('/settings', saved)).status, 409);
  assert.equal((await call('/server-stats')).status, 403);
  assert.equal((await call('/create-subscription', {})).status, 403);
  const restarted = createSettings(config);
  await restarted.init();
  assert.deepEqual(restarted.get(id), saved.modules);
  assert.equal(restarted.get(second).analytics, false);
  assert.equal((await Config.findOne({ guildId: id })).settings.get('old'), 'preserve');
});
test('PNG studio renders designs, rejects arbitrary colors and attaches a card without unwanted mentions', async () => {
  const m = settings.get(id);
  for (const pattern of ['waves', 'plain', 'orbit']) {
    const result = await call('/card-preview', { ...m, pattern, background: '#ffffff' });
    assert.equal(result.status, 200);
    const png = Buffer.from(await result.arrayBuffer());
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), 1000);
    assert.equal(png.readUInt32BE(20), 400);
  }
  assert.equal((await call('/card-preview', { ...m, accent: 'url(x)' })).status, 400);
  let payload;
  guild.channels.cache.set('welcome', {
    isSendable: () => true,
    send: async (obj) => {
      payload = obj;
    },
    isVoiceBased: () => false,
  });
  await welcome(
    { id: 'a', displayName: 'Mira', guild },
    { ...m, welcomeChannelId: 'welcome', welcome: false, cards: true },
  );
  assert.equal(payload.content, undefined);
  assert.deepEqual(payload.allowedMentions.parse, []);
  assert.deepEqual(payload.files[0].attachment, renderCard(m, 'Mira', guild.name));
});
test('concurrent messages award once per minute while daily activity counts human messages', async () => {
  const event = { guildId: id, author: { id: 'a' } };
  await Promise.all([activity.message(event), activity.message(event)]);
  await activity.message({ ...event, webhookId: 'w' });
  await activity.message({ ...event, author: { bot: true } });
  await activity.message({ ...event, guildId: second });
  assert.equal(await Profile.countDocuments(), 1);
  assert.equal((await Profile.findOne()).xp, 10);
  now += 60000;
  await activity.message(event);
  const profile = await Profile.findOne();
  assert.equal(profile.xp, 20);
  assert.deepEqual([...profile.badges], ['First words']);
  assert.equal((await activity.history(second)).length, 0);
  const days = (await (await call('/analytics')).json()).days;
  assert.equal(days.length, 14);
  assert.equal(
    days.reduce((n, d) => n + d.messages, 0),
    3,
  );
  assert.equal(badges({ messages: 50, minutes: 120, xp: 1000 }).length, 6);
});
test('voice sample requires company, ignores deafened users, bots, lobby and AFK, and returns private rank', async () => {
  const member = (id) => ({ id, user: { bot: false }, voice: { deaf: false } });
  const channel = {
    id: 'regular',
    isVoiceBased: () => true,
    members: [member('a'), { user: { bot: true } }, { ...member('b'), voice: { deaf: true } }],
  };
  guild.channels.cache.set('regular', channel);
  await activity.voice(guild);
  assert.equal((await Profile.findOne()).xp, 20);
  channel.members.push(member('c'));
  guild.channels.cache.set(lobby, { ...channel, id: lobby });
  guild.afkChannelId = 'afk';
  guild.channels.cache.set('afk', { ...channel, id: 'afk' });
  await activity.voice(guild);
  assert.equal((await Profile.findOne({ memberId: 'a' })).xp, 22);
  assert.equal((await activity.history(id)).at(-1).minutes, 2);
  const rank = commands.find((c) => c.data.name === 'chaya-rank');
  assert.match(await rank.run({ guildId: id, user: { id: 'a' } }, services), /First words/);
  assert.match(await activity.rank(second, 'a'), /0 XP/);
  let denied;
  await handleCommand(
    {
      isChatInputCommand: () => true,
      inCachedGuild: () => true,
      guildId: id,
      commandName: 'chaya-timeout',
      reply: (d) => {
        denied = d;
      },
    },
    services,
  );
  assert.match(denied.content, /disabled/);
});
test('temporary rooms inherit permissions, move the entrant and only delete tracked empty rooms', async () => {
  const cache = guild.channels.cache;
  cache.set(lobby, {
    id: lobby,
    type: ChannelType.GuildVoice,
    parentId: 'category',
    permissionOverwrites: { cache: [{ id: 'allow' }] },
  });
  let deletes = 0,
    created = 0,
    channel;
  guild.channels.create = async (options) => {
    assert.equal(options.userLimit, 6);
    assert.equal(options.parent, 'category');
    assert.deepEqual(options.permissionOverwrites, [{ id: 'allow' }]);
    created++;
    channel = {
      id: 'room',
      type: options.type,
      members: new Map(),
      delete: async () => {
        cache.delete('room');
        deletes++;
      },
    };
    cache.set('room', channel);
    return channel;
  };
  const member = {
    id: 'a',
    user: { bot: false },
    voice: { channelId: lobby, setChannel: async (c) => c.members.set('a', member) },
  };
  const join = { guild, member, channelId: lobby };
  await rooms.change({}, join);
  await rooms.change({}, join);
  assert.equal(created, 1);
  assert.equal(await Room.countDocuments(), 1);
  await rooms.sweep(guild);
  assert.equal(deletes, 0);
  channel.members.clear();
  await rooms.change({ channelId: 'room' }, { guild, member, channelId: null });
  assert.equal(deletes, 1);
  member.voice.setChannel = async () => {
    throw new Error('move blocked');
  };
  await assert.rejects(rooms.change({}, join), /move blocked/);
  assert.equal(await Room.countDocuments(), 0);
  assert(cache.has(lobby));
});
test('Discord events route human activity to the correct guild and drain on shutdown', async () => {
  const stop = bindEvents(services);
  const member = { id: 'event', guild, user: { bot: false } };
  client.emit(Events.GuildMemberAdd, member);
  client.emit(Events.GuildMemberRemove, member);
  client.emit(Events.MessageCreate, { guildId: id, author: member });
  client.emit(Events.VoiceStateUpdate, { channelId: null }, { guild, member, channelId: null });
  await stop();
  const d = (await activity.history(id)).at(-1);
  assert.equal(d.joins, 1);
  assert.equal(d.leaves, 1);
  assert.equal(await Profile.countDocuments({ memberId: 'event' }), 1);
});
