/* global db */
if (!process.env.CHAYA_DB_PASSWORD || !process.env.MONGO_INITDB_ROOT_PASSWORD) {
  throw new Error('Set both database passwords before first start');
}
db.getSiblingDB('chaya').createUser({
  user: 'chaya',
  pwd: process.env.CHAYA_DB_PASSWORD,
  roles: [{ role: 'readWrite', db: 'chaya' }],
});
