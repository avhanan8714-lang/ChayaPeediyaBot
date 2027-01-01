const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true },
    pending: { type: Boolean, default: false },
    discordId: { type: String, required: true, index: true },
    roleId: { type: String, required: true },
    expiresAt: { type: Date, default: null }, // null means lifetime
    active: { type: Boolean, default: true },
    lifetime: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { autoIndex: false, optimisticConcurrency: true },
);

subscriptionSchema.index({ guildId: 1, discordId: 1, roleId: 1 }, { unique: true });
subscriptionSchema.index({ guildId: 1, active: 1, expiresAt: 1 });
subscriptionSchema.index({ guildId: 1, pending: 1 });

module.exports = mongoose.model('Subscription', subscriptionSchema);
