const Log = require('../models/Log');

const logger = {
  async log(action, discordId, details) {
    console.log(`[${new Date().toISOString()}] ${action} | User: ${discordId || 'N/A'} | ${details}`);
    try {
      await Log.create({ action, discordId, details });
    } catch (err) {
      console.error('Failed to save log to database:', err);
    }
  },

  async error(details, discordId = null) {
    await this.log('ERROR', discordId, details);
  }
};

module.exports = logger;
