const { Events } = require('discord.js');
const { commands, handleCommand } = require('../commands');
const { scheduleExpiry } = require('../services/expiryService');
const logger = require('../utils/logger');
async function welcome(member, guild) {
  if (!guild.welcomeChannelId) return;
  const channel = member.guild.channels.cache.get(guild.welcomeChannelId);
  if (!channel?.isSendable()) throw new Error('Welcome channel unavailable');
  const content = guild.welcomeText.replace(/\{(user|server)\}/g, (_, key) =>
    key === 'user' ? '<@' + member.id + '>' : member.guild.name,
  );
  await channel.send({
    content: content.slice(0, 2000),
    allowedMentions: { parse: [], users: [member.id] },
  });
}
function bindEvents(services) {
  const { client, config, memberships } = services;
  let stopExpiry;
  const tasks = new Set();
  function listen(event, fn) {
    const handler = (...args) => {
      const task = fn(...args)
        .catch(() => logger.error('DISCORD_EVENT_FAILED'))
        .finally(() => tasks.delete(task));
      tasks.add(task);
    };
    client.on(event, handler);
    return () => client.off(event, handler);
  }
  const listeners = [];
  listeners.push(
    listen(Events.ClientReady, async () => {
      if (stopExpiry) return;
      stopExpiry = scheduleExpiry(config.guilds, memberships);
      await logger.audit('BOT_STARTED');
      for (const id of config.guilds.keys()) {
        const guild = client.guilds.cache.get(id);
        if (!guild?.available) {
          logger.error('GUILD_UNAVAILABLE', id);
          continue;
        }
        if (config.commands) {
          try {
            // Upsert only our named guild commands. Preserve all unrelated commands.
            for (const command of commands) await guild.commands.create(command.data);
          } catch {
            logger.error('COMMAND_REGISTRATION_FAILED', id);
          }
        }
      }
    }),
  );
  if (config.commands)
    listeners.push(listen(Events.InteractionCreate, (i) => handleCommand(i, services)));
  listeners.push(
    listen(Events.GuildMemberAdd, async (member) => {
      const guild = config.guilds.get(member.guild.id);
      if (!guild || member.user.bot) return;
      await Promise.all([
        welcome(member, guild).catch(() => logger.error('WELCOME_FAILED', guild.id)),
        memberships.sweep(guild.id, { full: true, discordId: member.id }),
      ]);
    }),
  );
  client.on(Events.Error, () => logger.error('DISCORD_ERROR'));
  client.on(Events.ShardError, () => logger.error('SHARD_ERROR'));
  return async () => {
    for (const off of listeners) off();
    await Promise.all([stopExpiry?.(), ...tasks]);
  };
}
module.exports = { bindEvents, welcome };
