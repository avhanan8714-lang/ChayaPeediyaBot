const { ChannelType } = require('discord.js');
const { Room } = require('../models/Community');
const logger = require('../utils/logger');
function createRooms(settings) {
  const queues = new Map();
  function run(guild, work) {
    const prior = queues.get(guild.id) || Promise.resolve();
    const task = prior
      .catch(() => {})
      .then(work)
      .finally(() => {
        if (queues.get(guild.id) === task) queues.delete(guild.id);
      });
    queues.set(guild.id, task);
    return task;
  }
  async function cleanup(guild, row) {
    const channel = guild.channels.cache.get(row.channelId);
    if (channel) {
      if (channel.type !== ChannelType.GuildVoice || channel.members.size || !guild.available)
        return;
      await channel.delete('Empty temporary room');
    }
    await Room.deleteOne({ _id: row._id, guildId: guild.id });
  }
  function sweep(guild) {
    return run(guild, async () => {
      if (!guild.available) return;
      for (const row of await Room.find({ guildId: guild.id }))
        await cleanup(guild, row).catch(() => logger.error('ROOM_CLEANUP_FAILED', guild.id));
    });
  }
  function change(old, state) {
    const { guild, member } = state;
    if (old.channelId === state.channelId) return;
    return run(guild, async () => {
      if (!guild.available) return;
      const guildId = guild.id;
      if (old.channelId) {
        const row = await Room.findOne({ guildId, channelId: old.channelId });
        if (row) await cleanup(guild, row);
      }
      const m = settings.get(guildId);
      if (
        !m.temporaryVoice ||
        !state.channelId ||
        member?.user.bot ||
        !member ||
        member.voice.channelId !== m.lobbyId ||
        state.channelId !== m.lobbyId
      )
        return;
      const lobby = guild.channels.cache.get(m.lobbyId);
      if (lobby?.type !== ChannelType.GuildVoice || guild.afkChannelId === lobby.id) return;
      const ownerId = member.id;
      let row = await Room.findOne({ guildId, ownerId });
      let channel = row && guild.channels.cache.get(row.channelId);
      if (!channel) {
        if (row) await Room.deleteOne({ _id: row._id });
        if ((await Room.countDocuments({ guildId })) >= 25) return;
        // Copy the lobby's overwrites. Room owners never receive Manage Channels.
        channel = await guild.channels.create({
          name: (member.displayName || 'Member').slice(0, 60) + ' · Voice',
          type: ChannelType.GuildVoice,
          parent: lobby.parentId,
          userLimit: m.roomLimit,
          permissionOverwrites: [...lobby.permissionOverwrites.cache.values()],
          reason: 'Temporary voice room',
        });
        try {
          row = await Room.create({ guildId, channelId: channel.id, ownerId });
        } catch (e) {
          if (!channel.members.size) await channel.delete('Failed to record temporary room');
          throw e;
        }
      }
      try {
        if (member.voice.channelId === m.lobbyId)
          await member.voice.setChannel(channel, 'Joined voice lobby');
        else await cleanup(guild, row);
      } catch (e) {
        await cleanup(guild, row);
        throw e;
      }
    });
  }
  return { change, sweep };
}
module.exports = { createRooms };
