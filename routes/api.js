const express = require('express');
const router = express.Router();
const auth = require('./auth');
const statsService = require('../services/statsService');
const subscriptionService = require('../services/subscriptionService');
const logger = require('../utils/logger');

module.exports = (client) => {
  // GET /server-stats (Public or Private depending on preference, usually public for PHP site)
  router.get('/server-stats', (req, res) => {
    const stats = statsService.getStats(client);
    res.json(stats);
  });

  // GET /bot-status
  router.get('/bot-status', (req, res) => {
    res.json({
      online: client.isReady(),
      latency: client.ws.ping,
      uptime: process.uptime()
    });
  });

  // --- Protected Endpoints ---
  router.use(auth);

  // POST /create-subscription
  router.post('/create-subscription', async (req, res) => {
    try {
      const { discordId, roleId, durationDays, lifetime } = req.body;
      if (!discordId || !roleId) {
        return res.status(400).json({ error: 'Missing discordId or roleId' });
      }

      const sub = await subscriptionService.createSubscription(client, { 
        discordId, roleId, durationDays, lifetime 
      });
      res.json({ success: true, subscription: sub });
    } catch (err) {
      await logger.error(`API create-subscription error: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  });

  // POST /extend-subscription
  router.post('/extend-subscription', async (req, res) => {
    try {
      const { discordId, roleId, extraDays } = req.body;
      const sub = await subscriptionService.extendSubscription(client, { 
        discordId, roleId, extraDays 
      });
      res.json({ success: true, subscription: sub });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /remove-subscription
  router.post('/remove-subscription', async (req, res) => {
    try {
      const { discordId, roleId } = req.body;
      const sub = await subscriptionService.removeSubscription(client, { discordId, roleId });
      res.json({ success: true, message: 'Subscription removed' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /sync-memberships
  router.post('/sync-memberships', async (req, res) => {
    try {
      const result = await subscriptionService.syncMemberships(client);
      res.json({ success: true, result });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
