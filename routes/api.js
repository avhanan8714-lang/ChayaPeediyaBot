const express = require('express');
const { rateLimit } = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const path = require('node:path');
const { z } = require('zod');
const { snowflake } = require('../config');
const { RequestError } = require('../utils/errors');
const logger = require('../utils/logger');
const auth = require('./auth');
const { register } = require('../commands');
const { modules } = require('../services/settings');
const { renderCard } = require('../services/card');
const Subscription = require('../models/Subscription');

const days = z
  .union([
    z.number(),
    z
      .string()
      .regex(/^[1-9]\d{0,3}$/)
      .transform(Number),
  ])
  .pipe(z.int().min(1).max(3650));
const identity = z.strictObject({ discordId: snowflake, roleId: snowflake });
const schemas = {
  create: z.union([
    identity.extend({ lifetime: z.literal(true), durationDays: days.optional() }),
    identity.extend({ lifetime: z.literal(false).optional(), durationDays: days }),
  ]),
  extend: identity.extend({ extraDays: days }),
  remove: identity,
};
function limiter(limit) {
  return rateLimit({
    windowMs: 60000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded' },
  });
}
function createApp({
  config,
  client,
  stats,
  memberships,
  settings,
  activity,
  dbReady = () => true,
}) {
  const app = express();
  app.disable('x-powered-by');
  if (config.proxy) app.set('trust proxy', config.proxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'upgrade-insecure-requests': null,
          'img-src': ["'self'", 'blob:'],
          'script-src': ["'self'"],
          'style-src': ["'self'"],
          'frame-ancestors': ["'none'"],
        },
      },
    }),
  );
  app.get('/health', (_req, res) => res.type('text').send('OK'));
  app.get('/ready', (_req, res) => {
    const ready =
      dbReady() &&
      client.isReady() &&
      [...config.guilds.keys()].every((id) => client.guilds.cache.get(id)?.available);
    res.status(ready ? 200 : 503).json({ ready });
  });
  app.use(limiter(180));
  app.use('/admin', express.static(path.join(__dirname, '../public'), { dotfiles: 'deny' }));
  const publicCors = cors({ origin: config.origins, methods: ['GET'] });
  const api = express.Router({ mergeParams: true });
  api.use((req, res, next) => {
    req.guild = config.guilds.get(req.params.guildId ?? config.primary);
    if (!req.guild) return res.status(404).json({ error: 'Unknown guild' });
    next();
  });
  api.options(['/server-stats', '/bot-status'], publicCors);
  api.get('/server-stats', publicCors, (req, res) => {
    if (settings && !settings.get(req.guild.id).publicStats)
      throw new RequestError(403, 'Public counts disabled');
    res.json(stats.get(req.guild.id));
  });
  api.get('/bot-status', publicCors, (_req, res) =>
    res.json({ online: client.isReady(), latency: client.ws.ping, uptime: process.uptime() }),
  );
  api.use(limiter(45), auth, express.json({ limit: '8kb', inflate: false }));
  function admin(req, res, next) {
    if (!req.isAdmin || !settings) throw new RequestError(403, 'An administrator key is required');
    next();
  }
  api.get('/settings', admin, (req, res) => res.json(settings.read(req.guild.id)));
  api.put('/settings', admin, limiter(10), async (req, res) => {
    const id = req.guild.id;
    const saved = await settings.save(id, req.body);
    await logger.audit('SETTINGS_UPDATED', { guildId: id });
    let commandsSynced = true;
    try {
      await register(client.guilds.cache.get(id), saved.modules);
    } catch {
      commandsSynced = false;
      logger.error('COMMAND_REGISTRATION_FAILED', id);
    }
    res.json({ ...saved, commandsSynced });
  });
  api.post('/card-preview', admin, (req, res) => {
    const input = modules.safeParse({
      ...req.body,
      temporaryVoice: false,
      cards: false,
      welcome: false,
    });
    if (!input.success) throw new RequestError(400, 'Invalid design');
    res
      .type('png')
      .send(
        renderCard(input.data, 'Mira', client.guilds.cache.get(req.guild.id)?.name || 'Tea House'),
      );
  });
  api.get('/analytics', admin, async (req, res) =>
    res.json({ days: await activity.history(req.guild.id) }),
  );
  api.get('/summary', async (req, res) => {
    const guildId = req.guild.id;
    const [active, pending] = await Promise.all([
      Subscription.countDocuments({
        guildId,
        active: true,
        $or: [{ lifetime: true }, { expiresAt: { $gt: new Date() } }],
      }),
      Subscription.countDocuments({ guildId, pending: true }),
    ]);
    res.json({
      guildId,
      active,
      pending,
      admin: req.isAdmin,
      name: client.guilds.cache.get(guildId)?.name || 'Discord server',
      ...stats.get(guildId),
    });
  });
  for (const [action, schema] of Object.entries(schemas)) {
    api.post('/' + action + '-subscription', async (req, res) => {
      if (action !== 'remove' && settings && !settings.get(req.guild.id).memberships)
        throw new RequestError(403, 'Membership writes disabled');
      const input = schema.safeParse(req.body);
      if (!input.success) throw new RequestError(400, 'Invalid subscription fields');
      const subscription = await memberships.mutate(action, req.guild.id, input.data);
      const pending = subscription.pending;
      const fields = [
        '_id',
        'guildId',
        'discordId',
        'roleId',
        'createdAt',
        'expiresAt',
        'active',
        'lifetime',
        'pending',
        '__v',
      ];
      const record = Object.fromEntries(fields.map((field) => [field, subscription[field]]));
      res.status(pending ? 202 : 200).json({
        success: true,
        pending,
        ...(action === 'remove' ? { message: 'Subscription removed' } : { subscription: record }),
      });
    });
  }
  api.post('/sync-memberships', limiter(3), async (req, res) => {
    if (!z.strictObject({}).safeParse(req.body ?? {}).success)
      throw new RequestError(400, 'Expected empty body');
    const result = await memberships.sweep(req.guild.id, { full: true });
    res.json({ success: true, result });
  });
  app.use('/api/guilds/:guildId', api);
  app.use('/', api);
  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err, req, res, _next) => {
    if (err instanceof RequestError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Body too large' });
    if (err.type === 'entity.parse.failed' || err instanceof URIError)
      return res.status(400).json({ error: 'Malformed request' });
    if (err.status === 415) return res.status(415).json({ error: 'Unsupported encoding' });
    logger.error('API_ERROR', req.guild?.id);
    res.status(500).json({ error: 'Internal service error' });
  });
  return app;
}
module.exports = { createApp };
