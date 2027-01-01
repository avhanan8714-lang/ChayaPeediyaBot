const { SlashCommandBuilder, MessageFlags, PermissionFlagsBits: P } = require('discord.js');
const Subscription = require('../models/Subscription');

const commands = [
  {
    data: new SlashCommandBuilder()
      .setName('chaya-stats')
      .setDescription('See member, presence and voice counts'),
    async run(i, { stats }) {
      const { members, online, voice } = stats.get(i.guildId);
      return `Members: ${members} · Online: ${online} · In voice: ${voice}`;
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('chaya-membership')
      .setDescription('Check your own memberships'),
    async run(i) {
      const records = await Subscription.find({
        guildId: i.guildId,
        discordId: i.user.id,
        active: true,
        $or: [{ lifetime: true }, { expiresAt: { $gt: new Date() } }],
      })
        .limit(25)
        .lean();
      return (
        records
          .map(
            (r) =>
              `<@&${r.roleId}> · ${r.lifetime ? 'Lifetime' : '<t:' + Math.floor(r.expiresAt / 1000) + ':R>'}${r.pending ? ' (pending)' : ''}`,
          )
          .join('\n') || 'No current memberships.'
      );
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('chaya-timeout')
      .setDescription('Temporarily restrict a member')
      .setDefaultMemberPermissions(P.ModerateMembers)
      .addUserOption((o) =>
        o.setName('member').setDescription('Member to time out').setRequired(true),
      )
      .addIntegerOption((o) =>
        o
          .setName('minutes')
          .setDescription('Duration in minutes')
          .setMinValue(1)
          .setMaxValue(1440)
          .setRequired(true),
      ),
    async run(i) {
      if (!i.memberPermissions.has(P.ModerateMembers)) return 'You need Moderate Members.';
      const target = await i.guild.members.fetch({
        user: i.options.getUser('member', true).id,
        force: true,
      });
      const actor = await i.guild.members.fetch({ user: i.user.id, force: true });
      if (
        !actor.permissions.has(P.ModerateMembers) ||
        !target.moderatable ||
        target.user.bot ||
        actor.id === target.id ||
        (actor.id !== i.guild.ownerId &&
          actor.roles.highest.comparePositionTo(target.roles.highest) <= 0)
      )
        return 'That member cannot be timed out.';
      const minutes = i.options.getInteger('minutes', true);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return 'Invalid duration.';
      await target.timeout(minutes * 60000, 'Chaya moderator ' + actor.id);
      return 'Timeout applied for ' + minutes + ' minutes.';
    },
  },
];
async function handleCommand(i, services) {
  if (!i.isChatInputCommand() || !i.inCachedGuild() || !services.config.guilds.has(i.guildId))
    return;
  const command = commands.find((c) => c.data.name === i.commandName);
  if (!command) return;
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    await i.editReply(await command.run(i, services));
  } catch {
    await i.editReply('Command failed. Check bot permissions and try again.');
  }
}
module.exports = { commands, handleCommand };
