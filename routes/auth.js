const logger = require('../utils/logger');

module.exports = (req, res, next) => {
  const apiKey = req.headers['authorization'];
  
  if (!apiKey || apiKey !== process.env.API_SECRET) {
    logger.error('Unauthorized API access attempt', req.ip);
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  next();
};
