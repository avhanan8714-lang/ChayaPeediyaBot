const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  discordId: { type: String, required: true, index: true },
  roleId: { type: String, required: true },
  expiresAt: { type: Date, default: null }, // null means lifetime
  active: { type: Boolean, default: true },
  lifetime: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Subscription', subscriptionSchema);
