const { timingSafeEqual, createHash } = require('node:crypto');
const digest = (value) => createHash('sha256').update(value).digest();
function auth(req, res, next) {
  const supplied = (req.get('authorization') || '').replace(/^Bearer +/i, '');
  if (!timingSafeEqual(digest(supplied), digest(req.guild.apiSecret)))
    return res.status(401).json({ error: 'Unauthorized' });
  res.set('Cache-Control', 'no-store');
  next();
}
module.exports = auth;
