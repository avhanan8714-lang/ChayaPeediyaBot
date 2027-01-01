const { Client, GatewayIntentBits: I } = require('discord.js');
const mongoose = require('mongoose');
const { once } = require('node:events');
const { loadConfig, ConfigError } = require('./config');
const { prepare, DuplicateMemberships, InvalidMemberships } = require('./models/prepare');
const { createMemberships } = require('./services/subscriptionService');
const { createStats } = require('./services/statsService');
const { rolesFor } = require('./discord/roles');
const { createApp } = require('./routes/api');
const { bindEvents } = require('./events');
const { createSettings } = require('./services/settings');
const { createRooms } = require('./services/rooms');
const { createActivity } = require('./services/activity');
const community = require('./models/Community');
const logger = require('./utils/logger');

async function start(config) {
  mongoose.connection.on('error', () => logger.error('DATABASE_ERROR'));
  const client = new Client({
    intents: [I.Guilds, I.GuildMessages, I.GuildMembers, I.GuildPresences, I.GuildVoiceStates],
    allowedMentions: { parse: [] },
  });
  const settings = createSettings(config);
  const services = {
    settings,
    rooms: createRooms(settings),
    activity: createActivity(settings),
    client,
    config,
    stats: createStats(client),
    memberships: createMemberships(config.guilds, rolesFor(client)),
    dbReady: () => mongoose.connection.readyState === 1,
  };
  let server,
    unbind,
    stopping = false;
  async function shutdown() {
    if (stopping) return;
    stopping = true;
    logger.info('STOPPING');
    const timeout = setTimeout(() => process.exit(1), 20000).unref();
    try {
      await Promise.all([
        unbind?.(),
        new Promise((resolve) => (server?.listening ? server.close(resolve) : resolve())),
      ]);
      await client.destroy();
      await mongoose.disconnect();
      clearTimeout(timeout);
    } catch {
      logger.error('SHUTDOWN_FAILED');
      process.exitCode = 1;
    }
  }
  let stage = 'DATABASE_CONNECT';
  try {
    await mongoose.connect(config.uri, { serverSelectionTimeoutMS: 10000 });
    mongoose.set('bufferCommands', false);
    stage = 'MEMBERSHIP_MIGRATION';
    if (await prepare(config.primary)) logger.info('LEGACY_MEMBERSHIPS_MIGRATED', config.primary);
    stage = 'GUILD_SETTINGS';
    await Promise.all([settings.init(), ...Object.values(community).map((model) => model.init())]);
    stage = 'DISCORD_LOGIN';
    unbind = bindEvents(services);
    await client.login(config.token);
    stage = 'HTTP_LISTEN';
    server = createApp(services).listen(config.port, config.host);
    await once(server, 'listening');
    server.on('error', () => {
      logger.error('HTTP_ERROR');
      process.exitCode = 1;
      void shutdown();
    });
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    logger.info('HTTP_LISTENING');
    return shutdown;
  } catch (e) {
    logger.error(stage + '_FAILED');
    await shutdown();
    throw e;
  }
}
async function main() {
  const config = loadConfig();
  if (process.argv.includes('--check')) {
    logger.info('CONFIG_VALID');
    return;
  }
  await start(config);
}
if (require.main === module)
  main().catch((error) => {
    if (
      error instanceof ConfigError ||
      error instanceof DuplicateMemberships ||
      error instanceof InvalidMemberships
    )
      logger.error(error.message);
    else logger.error('STARTUP_FAILED');
    process.exitCode = 1;
  });
module.exports = { start };
