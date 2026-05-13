const Subscription = require('../models/Subscription');
const subscriptionService = require('./subscriptionService');
const logger = require('../utils/logger');

const CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes

async function checkExpiries(client) {
  try {
    const now = new Date();
    const expiredSubs = await Subscription.find({
      active: true,
      lifetime: false,
      expiresAt: { $lt: now }
    });

    if (expiredSubs.length > 0) {
      console.log(`[ExpiryService] Found ${expiredSubs.length} expired subscriptions.`);
      
      for (const sub of expiredSubs) {
        await subscriptionService.removeSubscription(client, {
          discordId: sub.discordId,
          roleId: sub.roleId
        });
        await logger.log('SUBSCRIPTION_EXPIRED', sub.discordId, `Subscription for role ${sub.roleId} has expired.`);
      }
    }
  } catch (err) {
    console.error('Error in ExpiryService:', err);
  }
}

module.exports = {
  init: (client) => {
    checkExpiries(client);
    setInterval(() => checkExpiries(client), CHECK_INTERVAL);
    console.log('[ExpiryService] Initialized (Interval: 5m)');
  }
};
