const Subscription = require('./Subscription');
class DuplicateMemberships extends Error {}
class InvalidMemberships extends Error {}
async function prepare(primary) {
  await Subscription.createCollection();
  // Check the effective identity BEFORE modifying any legacy rows.
  const collisions = await Subscription.aggregate([
    {
      $group: {
        _id: {
          guildId: { $ifNull: ['$guildId', primary] },
          discordId: '$discordId',
          roleId: '$roleId',
        },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $limit: 1 },
  ]).allowDiskUse(true);
  if (collisions.length)
    throw new DuplicateMemberships('Duplicate subscriptions require manual review before upgrade');
  // A missing end date on an active, non-lifetime record is ambiguous.
  // Ask the operator to resolve it instead of granting or revoking indefinitely.
  if (
    await Subscription.exists({
      active: true,
      lifetime: { $ne: true },
      expiresAt: { $not: { $type: 'date' } },
    })
  ) {
    throw new InvalidMemberships(
      'Active subscriptions without a valid expiry require manual review',
    );
  }
  const result = await Subscription.updateMany({ guildId: null }, { $set: { guildId: primary } });
  await Subscription.createIndexes();
  return result.modifiedCount;
}
module.exports = { prepare, DuplicateMemberships, InvalidMemberships };
