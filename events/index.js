const { Events } = require('discord.js');
const { handleCommand, register } = require('../commands');
const { scheduleExpiry } = require('../services/expiryService');
const { renderCard } = require('../services/card');
const logger = require('../utils/logger');
async function welcome(member, guild) {
  if (!guild.welcomeChannelId || (!guild.cards && guild.welcome === false)) return;
  const channel = member.guild.channels.cache.get(guild.welcomeChannelId);
  if (!channel?.isSendable()) throw new Error('Welcome channel unavailable');
  const content = guild.welcomeText.replace(/\{(user|server)\}/g, (_, key) =>
    key === 'user' ? '<@' + member.id + '>' : member.guild.name,
  );
  const message = { allowedMentions: { parse: [], users: [member.id] } };
  if (guild.welcome !== false) message.content = content.slice(0, 2000);
  if (guild.cards)
    message.files = [
      {
        attachment: renderCard(guild, member.displayName, member.guild.name),
        name: 'welcome.png',
        description: (guild.headline + ' ' + member.displayName + ' · ' + member.guild.name).slice(
          0,
          256,
        ),
      },
    ];
  await channel.send(message);
}
function bindEvents(services) {
  const { client, config, memberships, settings, activity, rooms } = services;
  let stopExpiry, timer, running;
  const tasks = new Set(),
    listeners = [];
  function listen(event, fn) {
    const handler = (...args) => {
      const task = Promise.resolve()
        .then(() => fn(...args))
        .catch(() => logger.error('DISCORD_EVENT_FAILED'))
        .finally(() => tasks.delete(task));
      tasks.add(task);
    };
    client.on(event, handler);
    listeners.push(() => client.off(event, handler));
  }
  function sample() {
    if (running || !client.isReady()) return;
    running = Promise.all(
      [...config.guilds.keys()].map(async (id) => {
        const guild = client.guilds.cache.get(id);
        if (!guild?.available) return;
        await activity.voice(guild).catch(() => logger.error('ACTIVITY_FAILED', id));
        await rooms.sweep(guild).catch(() => logger.error('ROOM_CLEANUP_FAILED', id));
      }),
    ).finally(() => {
      running = undefined;
    });
  }
  listen(Events.ClientReady, async () => {
    if (stopExpiry) return;
    stopExpiry = scheduleExpiry(config.guilds, memberships);
    if (activity) timer = setInterval(sample, 60000);
    await logger.audit('BOT_STARTED');
    for (const id of config.guilds.keys()) {
      const guild = client.guilds.cache.get(id);
      if (!guild?.available) {
        logger.error('GUILD_UNAVAILABLE', id);
        continue;
      }
      if (rooms) await rooms.sweep(guild).catch(() => logger.error('ROOM_CLEANUP_FAILED', id));
      try {
        await register(guild, settings?.get(id), config.commands);
      } catch {
        logger.error('COMMAND_REGISTRATION_FAILED', id);
      }
    }
  });
  listen(Events.InteractionCreate, (i) => handleCommand(i, services));
  listen(Events.GuildMemberAdd, async (member) => {
    const guild = config.guilds.get(member.guild.id);
    if (!guild || member.user.bot) return;
    await Promise.all([
      welcome(member, settings?.get(guild.id) || guild).catch(() =>
        logger.error('WELCOME_FAILED', guild.id),
      ),
      memberships.sweep(guild.id, { full: true, discordId: member.id }),
      activity?.count(guild.id, 'joins'),
    ]);
  });
  listen(Events.GuildMemberRemove, (member) => {
    if (config.guilds.has(member.guild.id) && !member.user.bot)
      return activity?.count(member.guild.id, 'leaves');
  });
  listen(Events.MessageCreate, (message) => {
    if (config.guilds.has(message.guildId)) return activity?.message(message);
  });
  listen(Events.VoiceStateUpdate, (before, after) => {
    if (config.guilds.has(after.guild.id)) return rooms?.change(before, after);
  });
  listen(Events.Error, () => logger.error('DISCORD_ERROR'));
  listen(Events.ShardError, () => logger.error('SHARD_ERROR'));
  return async () => {
    for (const off of listeners) off();
    await Promise.all([...tasks]);
    clearInterval(timer);
    await Promise.all([stopExpiry?.(), running]);
  };
}
module.exports = { bindEvents, welcome };
