const logger = require('../utils/logger');
function scheduleExpiry(guilds, memberships, interval = 300000) {
  let running;
  function tick() {
    if (running) return;
    running = Promise.all(
      [...guilds.keys()].map(async (id) => {
        try {
          await memberships.sweep(id);
        } catch (e) {
          if (e.status !== 409) logger.error('EXPIRY_FAILED', id);
        }
      }),
    ).finally(() => {
      running = undefined;
    });
  }
  tick();
  const timer = setInterval(tick, interval);
  return () => {
    clearInterval(timer);
    return running;
  };
}
module.exports = { scheduleExpiry };
