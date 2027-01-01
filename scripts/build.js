// Stage only files required by the service. Never copy environment files.
const { mkdirSync, cpSync, readdirSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const target = path.resolve('dist');
if (require('node:fs').existsSync(target)) {
  require('node:fs').rmSync(target, { recursive: true });
}
mkdirSync(target);
for (const name of [
  'index.js',
  'package.json',
  'package-lock.json',
  'config',
  'commands',
  'events',
  'discord',
  'models',
  'routes',
  'services',
  'utils',
  'public',
]) {
  cpSync(name, path.join(target, name), { recursive: true });
}
for (const name of readdirSync(target, { recursive: true }).filter((n) => n.endsWith('.js'))) {
  execFileSync(process.execPath, ['--check', path.join(target, name)]);
}
require('../dist/index.js');
console.log('Runtime staged and checked in dist/');
