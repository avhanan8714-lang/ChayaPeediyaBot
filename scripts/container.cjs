// Pipe into node on stdin inside a disposable Compose project, never a user database.
const assert = require('node:assert/strict');
const { Client } = require('discord.js');
const { MongoClient } = require('mongoose').mongo;
const { loadConfig } = require('./config');
const { start } = require('./index');
async function verify() {
  const cfg = loadConfig();
  assert.equal(process.env.CHAYA_SMOKE, 'isolated');
  assert.equal(new URL(cfg.uri).host, 'mongo:27017');
  assert.equal(cfg.primary, '123456789012345678');
  assert.equal(process.getuid(), 1000);
  const connection = new MongoClient(cfg.uri);
  await connection.connect();
  const rows = connection.db().collection('subscriptions');
  const identity = {
    roleId: cfg.guilds.get(cfg.primary).roleIds[0],
    discordId: String(BigInt(cfg.primary) + 1n),
  };
  if (process.env.VERIFY_RESTART === 'yes') {
    assert.equal(await rows.countDocuments({ ...identity, active: true, guildId: cfg.primary }), 1);
    console.log('Membership persisted across MongoDB restart');
    await connection.close();
    return;
  }
  assert.equal(await rows.countDocuments(), 0);
  await rows.insertOne({ ...identity, lifetime: true, active: true });
  await connection.close();
  Client.prototype.login = async function () {
    return undefined;
  };
  const stop = await start(cfg);
  try {
    const base = 'http://127.0.0.1:' + cfg.port;
    assert.equal((await fetch(base + '/health')).status, 200);
    assert.equal((await fetch(base + '/ready')).status, 503);
    assert.equal((await fetch(base + '/admin/')).status, 200);
    const headers = {
      Authorization: 'Bearer ' + cfg.guilds.get(cfg.primary).adminSecret,
      'Content-Type': 'application/json',
    };
    const summary = await fetch(base + '/summary', { headers });
    assert.equal((await summary.json()).active, 1);
    const { modules } = await (await fetch(base + '/settings', { headers })).json();
    const image = await fetch(base + '/card-preview', {
      method: 'POST',
      headers,
      body: JSON.stringify(modules),
    });
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/png');
    assert((await image.arrayBuffer()).byteLength > 1000);
    console.log('Unprivileged container, startup migration, HTTP, dashboard and PNG verified');
  } finally {
    await stop();
  }
}
verify().catch((e) => {
  console.error(
    'Container smoke test failed',
    e.name,
    e.code || '',
    e.stack
      ?.split('\n')
      .filter((s) => s.includes('[stdin]'))
      .slice(-1)[0],
  );
  process.exit(1);
});
