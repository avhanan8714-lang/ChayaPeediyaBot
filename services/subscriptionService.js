const Subscription = require('../models/Subscription');
const logger = require('../utils/logger');
const { RequestError } = require('../utils/errors');
const DAY = 86400000;

function createMemberships(guilds, roles, now = Date.now) {
  const locks = new Map();
  const sweeping = new Set();
  // One writer process. Re-read inside the queue so a delayed sweep cannot undo a renewal.
  async function serial({ guildId, discordId, roleId }, work) {
    const key = [guildId, discordId, roleId].join(':');
    const previous = locks.get(key) || Promise.resolve();
    const current = previous.catch(() => {}).then(work);
    locks.set(key, current);
    try {
      return await current;
    } finally {
      if (locks.get(key) === current) locks.delete(key);
    }
  }
  function allowed({ guildId, roleId }) {
    if (!guilds.get(guildId)?.roleIds.includes(roleId))
      throw new RequestError(403, 'Role is not configured for this guild');
  }
  async function reconcile(sub, checked = false) {
    let changed;
    try {
      allowed(sub);
      changed = await roles.apply(sub, checked);
    } catch {
      if (!sub.pending) {
        sub.pending = true;
        await sub.save();
      }
      logger.error('ROLE_RETRY_PENDING', sub.guildId);
      return false;
    }
    if (sub.pending) {
      sub.pending = false;
      await sub.save();
    }
    if (changed) await logger.audit(sub.active ? 'ROLE_ADDED' : 'ROLE_REMOVED', sub);
    return changed;
  }
  function mutate(
    action,
    guildId,
    { discordId, roleId, lifetime = false, durationDays, extraDays },
  ) {
    const identity = { guildId, discordId, roleId };
    allowed(identity);
    return serial(identity, async () => {
      let sub = await Subscription.findOne(identity);
      if (action === 'create') {
        await roles.check(identity);
        sub ??= new Subscription(identity);
        sub.active = true;
        sub.lifetime = lifetime;
        sub.expiresAt = lifetime ? null : new Date(now() + DAY * durationDays);
      } else {
        if (!sub) throw new RequestError(404, 'Subscription not found');
        if (action === 'extend') {
          if (!sub.active) throw new RequestError(404, 'Active subscription not found');
          if (!sub.lifetime)
            sub.expiresAt = new Date(
              Math.max(now(), sub.expiresAt?.getTime() || 0) + DAY * extraDays,
            );
        } else if (action === 'remove') sub.active = false;
        else throw new RequestError(400, 'Unknown action');
      }
      // Commit desired state before Discord I/O. A restart will retry any interrupted write.
      sub.pending = true;
      await sub.save();
      await logger.audit(
        'SUBSCRIPTION_' + { create: 'CREATED', extend: 'EXTENDED', remove: 'REMOVED' }[action],
        sub,
      );
      await reconcile(sub, action === 'create');
      return sub;
    });
  }
  async function sweep(guildId, { full = false, discordId } = {}) {
    if (!guilds.has(guildId)) throw new RequestError(404, 'Unknown guild');
    const globalSweep = !discordId;
    if (globalSweep && sweeping.has(guildId)) throw new RequestError(409, 'Sync in progress');
    if (globalSweep) sweeping.add(guildId);
    const result = { synced: 0, repaired: 0, pending: 0, failed: 0, expired: 0 };
    try {
      const active = full
        ? { active: true }
        : { active: true, lifetime: { $ne: true }, expiresAt: { $lte: new Date(now()) } };
      const filter = { guildId, $or: [active, { pending: true }] };
      if (discordId) filter.discordId = discordId;
      const cursor = Subscription.find(filter).select('guildId discordId roleId').lean().cursor();
      for await (const row of cursor) {
        try {
          await serial(row, async () => {
            const sub = await Subscription.findById(row._id);
            if (!sub || (!sub.pending && !sub.active)) return;
            if (sub.active && !sub.lifetime && sub.expiresAt && sub.expiresAt.getTime() <= now()) {
              sub.active = false;
              sub.pending = true;
              await sub.save();
              result.expired++;
              await logger.audit('SUBSCRIPTION_EXPIRED', sub);
            } else if (!full && !sub.pending) return;
            if (await reconcile(sub)) result.repaired++;
            if (sub.pending) result.pending++;
            result.synced++;
          });
        } catch {
          result.failed++;
          logger.error('MEMBERSHIP_SYNC_FAILED', guildId);
        }
      }
      return result;
    } finally {
      if (globalSweep) sweeping.delete(guildId);
    }
  }
  return { mutate, sweep };
}
module.exports = { createMemberships };
