const { z } = require('zod');
const snowflake = z
  .string()
  .regex(/^[1-9]\d{16,19}$/)
  .pipe(z.string().refine((v) => BigInt(v) <= 18446744073709551615n));
const key = z
  .string()
  .regex(/^[!-~]{32,256}$/)
  .refine((s) => new Set(s).size >= 8);
const guildSchema = z
  .strictObject({
    id: snowflake,
    roleIds: z.array(snowflake).min(1).max(100),
    apiSecret: key,
    adminSecret: key.optional(),
    welcomeChannelId: snowflake.optional(),
    welcomeText: z.string().trim().min(1).max(1500).default('Welcome {user} to {server}!'),
  })
  .refine((g) => !g.roleIds.includes(g.id), 'Cannot manage @everyone');
const csv = (s) => (s ? s.split(',').map((x) => x.trim()) : []);
const integer = (min, max) =>
  z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(min).max(max));
const schema = z.object({
  BOT_TOKEN: z.string().regex(/^\S{30,}$/),
  MONGO_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/[^\s/]+\/[^\s/?]+(?:\?\S+)?$/),
  HOST: z
    .string()
    .regex(/^[a-zA-Z0-9.:-]+$/)
    .default('127.0.0.1'),
  PORT: integer(1, 65535).default(3000),
  COMMANDS_ENABLED: z.enum(['true', 'false']).default('false'),
  TRUST_PROXY_HOPS: integer(0, 10).default(0),
  PUBLIC_ORIGINS: z
    .string()
    .default('')
    .transform(csv)
    .pipe(
      z.array(
        z.url({ protocol: /^https?$/ }).refine((v) => URL.canParse(v) && new URL(v).origin === v),
      ),
    ),
});
class ConfigError extends Error {}
function validate(schema, value, source) {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new ConfigError(
      source +
        ' invalid or missing ' +
        result.error.issues.map((i) => i.path.join('.') || 'fields').join(', '),
    );
  return result.data;
}
function loadConfig(env = process.env) {
  const base = validate(schema, env, 'Environment');
  const primary = validate(
    guildSchema,
    {
      id: env.GUILD_ID,
      apiSecret: env.API_SECRET,
      adminSecret: env.ADMIN_SECRET || undefined,
      roleIds: csv(env.ROLE_IDS),
      welcomeChannelId: env.WELCOME_CHANNEL_ID || undefined,
      welcomeText: env.WELCOME_TEXT || undefined,
    },
    'GUILD_ID / API_SECRET / ROLE_IDS / welcome',
  );
  let extra;
  try {
    extra = JSON.parse(env.GUILDS_JSON || '[]');
  } catch {
    throw new ConfigError('GUILDS_JSON must be a JSON array');
  }
  const all = [primary, ...validate(z.array(guildSchema).max(49), extra, 'GUILDS_JSON')];
  for (const field of ['id', 'apiSecret'])
    if (new Set(all.map((g) => g[field])).size !== all.length)
      throw new ConfigError('Guild IDs and API secrets must be unique');
  const credentials = all.flatMap((g) => [g.apiSecret, g.adminSecret]).filter(Boolean);
  if (new Set([base.BOT_TOKEN, ...credentials]).size !== credentials.length + 1)
    throw new ConfigError('Use separate bot and API credentials');
  return {
    token: base.BOT_TOKEN,
    uri: base.MONGO_URI,
    port: base.PORT,
    host: base.HOST,
    proxy: base.TRUST_PROXY_HOPS,
    origins: base.PUBLIC_ORIGINS,
    commands: base.COMMANDS_ENABLED === 'true',
    primary: primary.id,
    guilds: new Map(all.map((g) => [g.id, g])),
  };
}
module.exports = { loadConfig, ConfigError, snowflake };
