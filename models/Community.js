const mongoose = require('mongoose');
const schema = (fields) => new mongoose.Schema(fields, { versionKey: false });
const profile = schema({
  guildId: String,
  memberId: String,
  xp: Number,
  messages: Number,
  minutes: Number,
  lastMessage: Date,
  lastMinute: Number,
  badges: [String],
});
profile.index({ guildId: 1, memberId: 1 }, { unique: true });
const day = schema({
  guildId: String,
  date: Date,
  joins: Number,
  leaves: Number,
  messages: Number,
  minutes: Number,
});
day.index({ guildId: 1, date: 1 }, { unique: true });
day.index({ date: 1 }, { expireAfterSeconds: 90 * 86400 });
const room = schema({
  guildId: String,
  channelId: { type: String, unique: true },
  ownerId: String,
  createdAt: { type: Date, default: Date.now },
});
room.index({ guildId: 1, ownerId: 1 }, { unique: true });
module.exports = {
  Profile: mongoose.model('Profile', profile),
  Daily: mongoose.model('Daily', day),
  Room: mongoose.model('Room', room),
};
