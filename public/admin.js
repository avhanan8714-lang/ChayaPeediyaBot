'use strict';
const form = document.querySelector('#access');
const panel = document.querySelector('#summary');
const message = document.querySelector('#status');
let guild, key;
function disconnect() {
  key = guild = undefined;
  panel.hidden = true;
  form.hidden = false;
  form.reset();
  panel.querySelector('dl').replaceChildren();
  message.textContent = 'Disconnected.';
  form.elements.guild.focus();
}
async function request(path, method = 'GET') {
  const response = await fetch('/api/guilds/' + guild + '/' + path, {
    method,
    headers: { Authorization: 'Bearer ' + key },
    redirect: 'error',
    cache: 'no-store',
  });
  if (!response.ok)
    throw new Error(
      'Request failed (' + response.status + '). Check the guild, key and service status.',
    );
  return response.json();
}
async function refresh(sync = false) {
  const buttons = document.querySelectorAll('button');
  buttons.forEach((b) => (b.disabled = true));
  message.textContent = sync ? 'Syncing roles…' : 'Loading…';
  try {
    let outcome = 'Totals refreshed.';
    if (sync) {
      const { result: r } = await request('sync-memberships', 'POST');
      outcome = `Checked ${r.synced}, changed ${r.repaired}, pending ${r.pending}, failed ${r.failed}.`;
    }
    const data = await request('summary');
    document.querySelector('#server').textContent = 'Guild ' + data.guildId;
    const list = panel.querySelector('dl');
    list.replaceChildren();
    for (const [field, title] of Object.entries({
      active: 'Active subscriptions',
      pending: 'Pending changes',
      members: 'Members',
      online: 'Online',
      voice: 'In voice',
    })) {
      const item = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = title;
      dd.textContent = data[field].toLocaleString();
      item.append(dt, dd);
      list.append(item);
    }
    panel.hidden = false;
    form.hidden = true;
    message.textContent = outcome;
  } catch (error) {
    if (panel.hidden) key = undefined;
    message.textContent = error.message;
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}
form.addEventListener('submit', (event) => {
  event.preventDefault();
  guild = form.elements.guild.value;
  key = form.elements.key.value;
  form.elements.key.value = '';
  void refresh();
});
document.querySelector('#refresh').onclick = () => refresh();
document.querySelector('#disconnect').onclick = disconnect;
document.querySelector('#sync').onclick = () => {
  if (window.confirm('Apply role changes to guild ' + guild + '?')) void refresh(true);
};
window.addEventListener('pagehide', disconnect);
