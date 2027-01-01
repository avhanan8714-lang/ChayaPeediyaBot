function createStats(client) {
  const snapshots = new Map();
  function get(id) {
    const cached = snapshots.get(id);
    if (cached && Date.now() - cached.at < 30000) return cached.value;
    const guild = client.guilds.cache.get(id);
    if (!guild?.available) return cached?.value ?? { members: 0, online: 0, voice: 0 };
    let online = 0,
      voice = 0;
    for (const p of guild.presences.cache.values())
      if (['online', 'idle', 'dnd'].includes(p.status)) online++;
    for (const state of guild.voiceStates.cache.values()) if (state.channelId) voice++;
    const value = { members: guild.memberCount, online, voice };
    snapshots.set(id, { at: Date.now(), value });
    return value;
  }
  return { get };
}
module.exports = { createStats };
