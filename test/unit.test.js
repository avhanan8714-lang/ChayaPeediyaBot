const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { EventEmitter } = require('node:events');
const { PermissionFlagsBits: P, Events, MessageFlags } = require('discord.js');
const { loadConfig, ConfigError } = require('../config');
const { checkRole, rolesFor } = require('../discord/roles');
const { createStats } = require('../services/statsService');
const { scheduleExpiry } = require('../services/expiryService');
const { welcome, bindEvents } = require('../events');
const { handleCommand, commands } = require('../commands');
const logger = require('../utils/logger');
const guildId = '123456789012345678',
  roleId = '223456789012345678';
const random = () => randomBytes(32).toString('hex');
const env = {
  BOT_TOKEN: random(),
  MONGO_URI: 'mongodb://127.0.0.1/chaya',
  GUILD_ID: guildId,
  API_SECRET: random(),
  ROLE_IDS: roleId,
};

test('safe defaults, strict types, no secret values in diagnostics', () => {
  const config = loadConfig(env);
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 3000);
  assert.equal(config.commands, false);
  for (const bad of [
    { GUILD_ID: 'no' },
    { ROLE_IDS: guildId },
    { ROLE_IDS: '99999999999999999999' },
    { GUILDS_JSON: '{' },
    { API_SECRET: 'x' },
    { API_SECRET: env.BOT_TOKEN },
    { BOT_TOKEN: '' },
    { PORT: '-1' },
    { PUBLIC_ORIGINS: '*' },
    { TRUST_PROXY_HOPS: 'true' },
    { MONGO_URI: 'mongodb://local' },
    { COMMANDS_ENABLED: 'yes' },
    {
      GUILDS_JSON: JSON.stringify([{ id: roleId, roleIds: [guildId], apiSecret: env.API_SECRET }]),
    },
  ]) {
    assert.throws(
      () => loadConfig({ ...env, ...bad }),
      (e) =>
        e instanceof ConfigError &&
        !e.message.includes(env.API_SECRET) &&
        !e.message.includes(env.BOT_TOKEN),
    );
  }
});
const role = { id: roleId, editable: true, permissions: new Set() };
test('permission guard rejects managed, privileged, blocked and everyone roles', () => {
  const guild = { id: guildId };
  checkRole(guild, role);
  for (const blocked of [
    null,
    { ...role, id: guildId },
    { ...role, managed: true },
    { ...role, editable: false },
    ...[P.Administrator, P.ManageRoles, P.ManageChannels, P.ModerateMembers].map((flag) => ({
      ...role,
      permissions: new Set([flag]),
    })),
  ]) {
    assert.throws(() => checkRole(guild, blocked), { status: 403 });
  }
});
test('Discord adapter is idempotent, differentiates departed members from network failures', async () => {
  const cache = new Set();
  const member = { roles: { cache, add: (id) => cache.add(id), remove: (id) => cache.delete(id) } };
  const guild = {
    id: guildId,
    available: true,
    roles: { fetch: async () => role },
    members: { fetch: async () => member },
  };
  const adapter = rolesFor({ guilds: { cache: new Map([[guildId, guild]]) }, isReady: () => true });
  const row = { guildId, discordId: 'user', roleId, active: true };
  assert.equal(await adapter.apply(row), true);
  assert.equal(await adapter.apply(row), false);
  row.active = false;
  assert.equal(await adapter.apply(row), true);
  guild.members.fetch = async () => {
    throw Object.assign(new Error(), { code: 10007 });
  };
  assert.equal(await adapter.apply(row), false);
  await assert.rejects(adapter.apply({ ...row, active: true }), { code: 10007 });
  guild.members.fetch = async () => {
    throw new Error('Network');
  };
  await assert.rejects(adapter.apply(row), /Network/);
  guild.available = false;
  await assert.rejects(adapter.check(row), { status: 503 });
});
test('per-guild snapshot counts presence and voice states without REST calls', () => {
  const guild = {
    available: true,
    memberCount: 7,
    presences: { cache: ['online', 'dnd', 'idle', 'offline'].map((status) => ({ status })) },
    voiceStates: { cache: [{ channelId: 'c' }, { channelId: null }] },
  };
  const stats = createStats({ guilds: { cache: new Map([[guildId, guild]]) } });
  assert.deepEqual(stats.get(guildId), { members: 7, online: 3, voice: 1 });
  guild.memberCount = 9;
  assert.equal(stats.get(guildId).members, 7);
  assert.equal(stats.get(roleId).members, 0);
});
test('moderation requires actor authority, hierarchy, target eligibility and bounded duration', async () => {
  let minutes;
  const target = {
    id: 'b',
    user: { bot: false },
    roles: { highest: {} },
    moderatable: true,
    timeout: (ms) => {
      minutes = ms / 60000;
    },
  };
  const actor = {
    id: 'a',
    permissions: new Set([P.ModerateMembers]),
    roles: { highest: { comparePositionTo: () => 1 } },
  };
  const i = {
    memberPermissions: new Set(),
    user: actor,
    options: { getUser: () => target, getInteger: () => 15 },
    guild: { members: { fetch: async ({ user }) => (user === 'a' ? actor : target) } },
  };
  const timeout = commands.find((c) => c.data.name === 'chaya-timeout').run;
  assert.match(await timeout(i), /need/);
  i.memberPermissions.add(P.ModerateMembers);
  target.moderatable = false;
  assert.match(await timeout(i), /cannot/);
  target.moderatable = true;
  actor.roles.highest.comparePositionTo = () => 0;
  assert.match(await timeout(i), /cannot/);
  i.guild.ownerId = 'a';
  i.options.getInteger = () => 1441;
  assert.match(await timeout(i), /Invalid/);
  assert.equal(minutes, undefined);
  i.options.getInteger = () => 30;
  await timeout(i);
  assert.equal(minutes, 30);
});
test('slash replies are ephemeral and limited to configured guilds', async () => {
  let flags, reply;
  const i = {
    guildId: roleId,
    isChatInputCommand: () => true,
    inCachedGuild: () => true,
    commandName: 'chaya-stats',
    deferReply: (o) => {
      flags = o.flags;
    },
    editReply: (text) => {
      reply = text;
    },
  };
  const services = {
    config: loadConfig(env),
    stats: { get: () => ({ members: 3, online: 2, voice: 1 }) },
  };
  await handleCommand(i, services);
  assert.equal(flags, undefined);
  i.guildId = guildId;
  await handleCommand(i, services);
  assert.equal(flags, MessageFlags.Ephemeral);
  assert.match(reply, /Members: 3/);
});
test('welcome allows only the newcomer mention and rejects missing channels', async () => {
  let output;
  const member = { id: 'u', guild: { name: 'Server @everyone', channels: { cache: new Map() } } };
  const guild = { welcomeChannelId: 'c', welcomeText: 'Hello {user} at {server}' };
  await assert.rejects(welcome(member, guild), /channel/);
  member.guild.channels.cache.set('c', {
    isSendable: () => true,
    send: (value) => {
      output = value;
    },
  });
  await welcome(member, guild);
  assert.equal(output.content, 'Hello <@u> at Server @everyone');
  assert.deepEqual(output.allowedMentions, { parse: [], users: ['u'] });
});
test('ready and join events start one worker, upsert commands and detach cleanly', async (t) => {
  t.mock.method(logger, 'audit', async () => {});
  const calls = [],
    registered = [];
  const guild = {
    id: guildId,
    available: true,
    commands: { create: (c) => registered.push(c.name) },
  };
  const client = Object.assign(new EventEmitter(), {
    guilds: { cache: new Map([[guildId, guild]]) },
  });
  const stop = bindEvents({
    config: { ...loadConfig(env), commands: true },
    client,
    memberships: { sweep: async (...args) => calls.push(args) },
  });
  client.emit(Events.ClientReady);
  client.emit(Events.ClientReady);
  client.emit(Events.GuildMemberAdd, { guild, user: { bot: true } });
  client.emit(Events.GuildMemberAdd, { guild, id: 'a', user: { bot: false } });
  await stop();
  assert.deepEqual(calls, [[guildId], [guildId, { full: true, discordId: 'a' }]]);
  assert.equal(registered.length, 3);
  assert.equal(client.listenerCount(Events.GuildMemberAdd), 0);
});
test('worker isolates guild failures and drains on stop', async (t) => {
  const errors = t.mock.method(logger, 'error', () => {});
  const calls = [];
  const stop = scheduleExpiry(
    new Map([
      ['a', 1],
      ['b', 2],
    ]),
    {
      sweep: async (id) => {
        calls.push(id);
        if (id === 'a') throw new Error();
      },
    },
  );
  await stop();
  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(errors.mock.calls.length, 1);
});
