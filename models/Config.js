const mongoose = require('mongoose');

const configSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  modules: mongoose.Schema.Types.Mixed,
  revision: { type: Number, default: 0 },
  premiumRoles: { type: [String], default: [] },
  settings: {
    type: Map,
    of: mongoose.Schema.Types.Mixed,
    default: {},
  },
});

module.exports = mongoose.model('Config', configSchema);
