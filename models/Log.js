const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
  guildId: String,
  action: { type: String, required: true },
  discordId: { type: String },
  details: { type: String },
  timestamp: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Log', logSchema);
