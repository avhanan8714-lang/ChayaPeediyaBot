const { z } = require('zod');
const Config = require('../models/Config');
const { snowflake } = require('../config');
const { RequestError } = require('../utils/errors');
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const channel = z.union([snowflake, z.literal('')]);
const modules = z
  .strictObject({
    memberships: z.boolean(),
    publicStats: z.boolean(),
    statsCommand: z.boolean(),
    membershipCommand: z.boolean(),
    moderation: z.boolean(),
    temporaryVoice: z.boolean(),
    lobbyId: channel,
    roomLimit: z.int().min(0).max(99),
    messageXp: z.boolean(),
    voiceXp: z.boolean(),
    achievements: z.boolean(),
    analytics: z.boolean(),
    messagePoints: z.int().min(1).max(100),
    voicePoints: z.int().min(1).max(100),
    welcome: z.boolean(),
    welcomeChannelId: channel,
    welcomeText: z.string().trim().min(1).max(1500),
    cards: z.boolean(),
    accent: color,
    background: color,
    headline: z.string().trim().min(1).max(36),
    pattern: z.enum(['waves', 'orbit', 'plain']),
  })
  .refine((m) => !m.temporaryVoice || m.lobbyId, 'Choose a lobby')
  .refine((m) => !(m.cards || m.welcome) || m.welcomeChannelId, 'Choose a welcome channel');
function defaults(guild, commands) {
  return {
    memberships: true,
    publicStats: true,
    statsCommand: commands,
    membershipCommand: commands,
    moderation: commands,
    temporaryVoice: false,
    lobbyId: '',
    roomLimit: 6,
    messageXp: false,
    voiceXp: false,
    achievements: false,
    analytics: false,
    messagePoints: 10,
    voicePoints: 2,
    welcome: !!guild.welcomeChannelId,
    welcomeChannelId: guild.welcomeChannelId || '',
    welcomeText: guild.welcomeText || 'Welcome {user} to {server}!',
    cards: false,
    accent: '#ffbd73',
    background: '#134d43',
    headline: 'Welcome aboard',
    pattern: 'waves',
  };
}
function createSettings(config) {
  const state = new Map();
  const original = (id) => defaults(config.guilds.get(id), config.commands);
  for (const id of config.guilds.keys()) state.set(id, { revision: 0, modules: original(id) });
  function read(id) {
    return state.get(id) ?? { revision: 0, modules: original(id) };
  }
  async function init() {
    await Config.init();
    const rows = await Config.find({ guildId: { $in: [...config.guilds.keys()] } }).lean();
    for (const row of rows)
      if (row.modules)
        state.set(row.guildId, {
          revision: row.revision || 0,
          modules: modules.parse({ ...original(row.guildId), ...row.modules }),
        });
  }
  async function save(id, input) {
    const result = z.strictObject({ revision: z.int().nonnegative(), modules }).safeParse(input);
    if (!result.success) throw new RequestError(400, 'Check channel IDs, text, colors and limits.');
    const data = result.data;
    const conflict = () => new RequestError(409, 'Settings changed. Reload before editing.');
    if (read(id).revision !== data.revision) throw conflict();
    const filter = data.revision
      ? { revision: data.revision }
      : { $or: [{ revision: 0 }, { revision: { $exists: false } }] };
    let row;
    try {
      row = await Config.findOneAndUpdate(
        { guildId: id, ...filter },
        { $set: { modules: data.modules }, $inc: { revision: 1 } },
        { upsert: !data.revision, returnDocument: 'after' },
      );
    } catch (error) {
      if (error.code === 11000) throw conflict();
      throw error;
    }
    if (!row) throw conflict();
    state.set(id, { revision: row.revision, modules: data.modules });
    return read(id);
  }
  return { init, read, save, get: (id) => read(id).modules };
}
module.exports = { createSettings, defaults, modules };
