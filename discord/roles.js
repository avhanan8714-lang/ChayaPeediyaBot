const { PermissionFlagsBits: P } = require('discord.js');
const { RequestError } = require('../utils/errors');
const privileged = [
  'Administrator',
  'ManageGuild',
  'ManageNicknames',
  'PinMessages',
  'BypassSlowmode',
  'ManageRoles',
  'ManageChannels',
  'ManageWebhooks',
  'KickMembers',
  'BanMembers',
  'ModerateMembers',
  'ManageMessages',
  'ManageThreads',
  'ManageEvents',
  'ManageGuildExpressions',
  'MentionEveryone',
  'ViewAuditLog',
  'MuteMembers',
  'DeafenMembers',
  'MoveMembers',
].map((name) => P[name]);

function checkRole(guild, role) {
  if (
    !role ||
    role.id === guild.id ||
    role.managed ||
    !role.editable ||
    privileged.some((flag) => role.permissions.has(flag))
  ) {
    throw new RequestError(403, 'Role is unavailable, privileged or above the bot');
  }
}
function rolesFor(client) {
  function guildFor(id) {
    const guild = client.guilds.cache.get(id);
    if (!client.isReady() || !guild?.available)
      throw new RequestError(503, 'Discord guild unavailable');
    return guild;
  }
  async function check({ guildId, roleId }) {
    const guild = guildFor(guildId);
    checkRole(guild, await guild.roles.fetch(roleId, { force: true }));
  }
  async function apply(record, checked = false) {
    const { guildId, discordId, roleId, active } = record;
    const guild = guildFor(guildId);
    if (!checked) await check(record);
    let member;
    try {
      member = await guild.members.fetch({ user: discordId, force: true });
    } catch (e) {
      if (!active && e.code === 10007) return false;
      throw e;
    }
    if (member.roles.cache.has(roleId) === active) return false;
    if (active) await member.roles.add(roleId, 'Active membership');
    else await member.roles.remove(roleId, 'Inactive membership');
    return true;
  }
  return { check, apply };
}
module.exports = { rolesFor, checkRole };
