const Log = require('../models/Log');
// Log only controlled event names and IDs. Driver and HTTP errors may contain secrets.
function write(level, event, guildId, discordId) {
  console[level](
    JSON.stringify({ time: new Date().toISOString(), level, event, guildId, discordId }),
  );
}
const error = (event, guildId) => write('error', event, guildId);
const info = (event, guildId) => write('info', event, guildId);
async function audit(action, { guildId, discordId, roleId } = {}) {
  write('info', action, guildId, discordId);
  try {
    await Log.create({
      action,
      guildId,
      discordId,
      details: roleId ? 'Role ' + roleId : undefined,
    });
  } catch {
    error('AUDIT_WRITE_FAILED', guildId);
  }
}
module.exports = { error, info, audit };
