let cachedStats = {
  members: 0,
  online: 0,
  voice: 0,
  lastUpdated: 0
};

const CACHE_TTL = 30000; // 30 seconds

async function updateStats(client) {
  try {
    const guild = await client.guilds.fetch(process.env.GUILD_ID);
    if (!guild) return;

    const totalMembers = guild.memberCount;
    
    // Fetching members to get accurate presence/voice stats
    const members = await guild.members.fetch({ withPresences: true });
    
    const onlineMembers = members.filter(m => 
      m.presence?.status === 'online' || 
      m.presence?.status === 'idle' || 
      m.presence?.status === 'dnd'
    ).size;

    const voiceMembers = members.filter(m => m.voice.channelId !== null).size;

    cachedStats = {
      members: totalMembers,
      online: onlineMembers,
      voice: voiceMembers,
      lastUpdated: Date.now()
    };
  } catch (err) {
    console.error('Error updating stats:', err);
  }
}

module.exports = {
  getStats: (client) => {
    if (Date.now() - cachedStats.lastUpdated > CACHE_TTL) {
      updateStats(client);
    }
    return {
      members: cachedStats.members,
      online: cachedStats.online,
      voice: cachedStats.voice
    };
  },
  init: (client) => {
    updateStats(client);
    setInterval(() => updateStats(client), CACHE_TTL);
  }
};
