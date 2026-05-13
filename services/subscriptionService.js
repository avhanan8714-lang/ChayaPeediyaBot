const Subscription = require('../models/Subscription');
const logger = require('../utils/logger');

async function getMember(client, discordId) {
  const guild = await client.guilds.fetch(process.env.GUILD_ID);
  if (!guild) return null;
  try {
    return await guild.members.fetch(discordId);
  } catch (err) {
    return null;
  }
}

const subscriptionService = {
  async createSubscription(client, { discordId, roleId, durationDays, lifetime = false }) {
    let expiresAt = null;
    if (!lifetime) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + parseInt(durationDays));
    }

    // Check if subscription already exists
    let sub = await Subscription.findOne({ discordId, roleId });

    if (sub) {
      sub.expiresAt = expiresAt;
      sub.active = true;
      sub.lifetime = lifetime;
      await sub.save();
    } else {
      sub = await Subscription.create({
        discordId,
        roleId,
        expiresAt,
        lifetime,
        active: true
      });
    }

    // Assign Role
    const member = await getMember(client, discordId);
    if (member) {
      await member.roles.add(roleId);
      await logger.log('ROLE_ADDED', discordId, `Assigned role ${roleId} for subscription.`);
    } else {
      await logger.error(`Member not found in guild to assign role ${roleId}`, discordId);
    }

    return sub;
  },

  async extendSubscription(client, { discordId, roleId, extraDays }) {
    const sub = await Subscription.findOne({ discordId, roleId, active: true });
    if (!sub) throw new Error('No active subscription found to extend.');

    if (sub.lifetime) return sub;

    const currentExpiry = sub.expiresAt || new Date();
    sub.expiresAt = new Date(currentExpiry.getTime() + (extraDays * 24 * 60 * 60 * 1000));
    await sub.save();

    await logger.log('SUBSCRIPTION_EXTENDED', discordId, `Extended role ${roleId} by ${extraDays} days.`);
    return sub;
  },

  async removeSubscription(client, { discordId, roleId }) {
    const sub = await Subscription.findOne({ discordId, roleId });
    if (sub) {
      sub.active = false;
      await sub.save();
    }

    // Remove Role
    const member = await getMember(client, discordId);
    if (member) {
      await member.roles.remove(roleId);
      await logger.log('ROLE_REMOVED', discordId, `Removed role ${roleId} | Subscription disabled.`);
    }

    return sub;
  },

  async syncMemberships(client) {
    const activeSubs = await Subscription.find({ active: true });
    const guild = await client.guilds.fetch(process.env.GUILD_ID);
    if (!guild) return;

    let repairs = 0;
    for (const sub of activeSubs) {
      try {
        const member = await guild.members.fetch(sub.discordId);
        if (member && !member.roles.cache.has(sub.roleId)) {
          await member.roles.add(sub.roleId);
          repairs++;
        }
      } catch (err) {
        // Member might have left the server
      }
    }

    await logger.log('SYNC_COMPLETE', null, `Synced ${activeSubs.length} memberships. Repaired ${repairs} missing roles.`);
    return { synced: activeSubs.length, repaired: repairs };
  }
};

module.exports = subscriptionService;
