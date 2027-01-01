const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { createInterface } = require('node:readline/promises');
const { Writable } = require('node:stream');
const { loadConfig, snowflake } = require('../config');
const { parseEnv } = require('node:util');
function generate({ id, roles, token, uri }) {
  const key = () => randomBytes(32).toString('hex');
  if ([token, uri].some((v) => /['\r\n]/.test(v))) throw new Error();
  const data =
    [
      "BOT_TOKEN='" + token + "'",
      "MONGO_URI='" + uri + "'",
      'API_SECRET=' + key(),
      'ADMIN_SECRET=' + key(),
      'GUILD_ID=' + id,
      'ROLE_IDS=' + roles,
      'HOST=127.0.0.1',
      'PORT=3000',
      'COMMANDS_ENABLED=false',
    ].join('\n') + '\n';
  loadConfig(parseEnv(data));
  return data;
}
async function main() {
  if (fs.existsSync('.env')) {
    console.log('Existing .env left untouched. Run npm run config:check.');
    return;
  }
  if (!process.stdin.isTTY) throw new Error();
  let hidden = false;
  const output = new Writable({
    write(chunk, enc, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  async function ask(label, secret = false) {
    process.stdout.write(label + ' ');
    hidden = secret;
    const value = (await rl.question('')).trim();
    if (secret) process.stdout.write('\n');
    hidden = false;
    return value;
  }
  try {
    console.log(
      'Chaya Peediya · First server\nEnable Members and Presence intents. Place your bot above its membership roles.',
    );
    let id, roles;
    do {
      id = await ask('1. Primary Discord server ID (17–20 digits)');
    } while (!snowflake.safeParse(id).success);
    do {
      roles = await ask('2. Membership role IDs, separated by commas');
    } while (
      !roles.split(',').every((r) => r.trim() !== id && snowflake.safeParse(r.trim()).success)
    );
    const uri =
      (await ask('3. MongoDB URI including database (hidden, Enter for local chaya)', true)) ||
      'mongodb://127.0.0.1:27017/chaya';
    const token = await ask('4. Discord bot token (hidden)', true);
    fs.writeFileSync('.env', generate({ id, roles, uri, token }), { flag: 'wx', mode: 0o600 });
    console.log(
      'Saved .env. Keep it private. Use ADMIN_SECRET for /admin/ and API_SECRET for your integration. Run npm start.',
    );
  } finally {
    rl.close();
  }
}
if (require.main === module)
  main().catch(() => {
    console.error(
      'Setup failed. Use a terminal, check the URI and token, and confirm file permissions.',
    );
    process.exitCode = 1;
  });
module.exports = { generate };
