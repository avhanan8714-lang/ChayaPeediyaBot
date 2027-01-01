const { timingSafeEqual, createHash } = require('node:crypto');
const digest = (value) => createHash('sha256').update(value).digest();
function auth(req, res, next) {
  const supplied = (req.get('authorization') || '').replace(/^Bearer +/i, '');
  const input = digest(supplied);
  req.isAdmin = Boolean(
    req.guild.adminSecret && timingSafeEqual(input, digest(req.guild.adminSecret)),
  );
  if (!timingSafeEqual(input, digest(req.guild.apiSecret)) && !req.isAdmin)
    return res.status(401).json({ error: 'Unauthorized' });
  res.set('Cache-Control', 'no-store');
  next();
}
module.exports = auth;
