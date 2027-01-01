const { Profile, Daily } = require('../models/Community');
const logger = require('../utils/logger');
const DAY = 86400000;
const dayOf = (ms) => new Date(Math.floor(ms / DAY) * DAY);
const milestones = [
  ['messages', 1, 'First words'],
  ['messages', 50, 'Conversation starter'],
  ['minutes', 15, 'Voice regular'],
  ['minutes', 120, 'Long talk'],
  ['xp', 500, 'Level five'],
  ['xp', 1000, 'Level ten'],
];
function badges(profile) {
  return milestones.filter(([field, min]) => profile[field] >= min).map((x) => x[2]);
}
function describe(profile) {
  const xp = profile?.xp || 0;
  return `Level ${Math.floor(xp / 100)} · ${xp} XP · ${100 - (xp % 100)} XP to next level\n${profile?.messages || 0} qualifying messages · ${profile?.minutes || 0} voice minutes\nMilestones: ${profile?.badges?.join(', ') || 'None yet'}`;
}
function createActivity(settings, now = Date.now) {
  async function count(guildId, field, n = 1) {
    if (!n || !settings.get(guildId).analytics) return;
    await Daily.updateOne(
      { guildId, date: dayOf(now()) },
      { $inc: { [field]: n } },
      { upsert: true },
    );
  }
  async function award(guildId, memberId, voice) {
    const m = settings.get(guildId),
      ms = now();
    const enabled = voice ? m.voiceXp : m.messageXp;
    if (!enabled && !m.achievements) return;
    const minute = Math.floor(ms / 60000);
    const field = voice ? 'lastMinute' : 'lastMessage';
    const identity = { guildId, memberId };
    const filter = {
      ...identity,
      $or: [
        { [field]: { $exists: false } },
        { [field]: voice ? { $lt: minute } : { $lte: new Date(ms - 60000) } },
      ],
    };
    const inc = {
      [voice ? 'minutes' : 'messages']: 1,
      xp: enabled ? (voice ? m.voicePoints : m.messagePoints) : 0,
    };
    let p;
    // The unique index prevents simultaneous first awards. A cooldown miss must not create a duplicate.
    const update = { $inc: inc, $set: { [field]: voice ? minute : new Date(ms) } };
    p = await Profile.findOneAndUpdate(filter, update, { returnDocument: 'after' });
    if (!p) {
      if (await Profile.exists(identity)) return;
      try {
        p = await Profile.findOneAndUpdate(filter, update, {
          upsert: true,
          returnDocument: 'after',
        });
      } catch (e) {
        if (e.code !== 11000) throw e;
        p = await Profile.findOneAndUpdate(filter, update, { returnDocument: 'after' });
        if (!p) return;
      }
    }
    if (m.achievements) {
      const earned = badges(p).filter((name) => !p.badges.includes(name));
      if (earned.length)
        await Profile.updateOne(identity, { $addToSet: { badges: { $each: earned } } });
    }
  }
  async function message(event) {
    if (!event.guildId || event.author.bot || event.webhookId || event.system) return;
    await Promise.all([
      count(event.guildId, 'messages'),
      award(event.guildId, event.author.id, false),
    ]);
  }
  async function voice(guild) {
    const m = settings.get(guild.id);
    if (!m.voiceXp && !m.achievements && !m.analytics) return;
    let participants = 0;
    for (const channel of guild.channels.cache.values()) {
      if (!channel.isVoiceBased() || channel.id === guild.afkChannelId || channel.id === m.lobbyId)
        continue;
      const eligible = [...channel.members.values()].filter(
        (member) => !member.user.bot && !member.voice.deaf,
      );
      if (eligible.length < 2) continue;
      participants += eligible.length;
      for (const member of eligible)
        await award(guild.id, member.id, true).catch(() =>
          logger.error('VOICE_XP_FAILED', guild.id),
        );
    }
    await count(guild.id, 'minutes', participants);
  }
  async function history(guildId) {
    if (!settings.get(guildId).analytics) return [];
    const end = dayOf(now()).getTime(),
      start = end - 13 * DAY;
    const rows = await Daily.find({
      guildId,
      date: { $gte: new Date(start), $lte: new Date(end) },
    }).lean();
    return Array.from({ length: 14 }, (_, i) => {
      const ms = start + i * DAY,
        r = rows.find((row) => row.date.getTime() === ms);
      return {
        date: new Date(ms).toISOString().slice(0, 10),
        messages: r?.messages || 0,
        minutes: r?.minutes || 0,
        joins: r?.joins || 0,
        leaves: r?.leaves || 0,
      };
    });
  }
  return {
    count,
    message,
    voice,
    history,
    rank: async (guildId, memberId) =>
      describe(await Profile.findOne({ guildId, memberId }).lean()),
  };
}
module.exports = { createActivity, badges, describe };
