'use strict';
const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const svgNS = 'http://www.w3.org/2000/svg';
const demo = new URLSearchParams(location.search).has('demo');
const form = $('#access');
let guild,
  key,
  state,
  days = [],
  page = 'overview',
  dirty = false,
  previewUrl;
const names = {
  overview: 'Overview',
  modules: 'Modules',
  studio: 'Welcome studio',
  roles: 'Memberships',
};
const paths = [
  'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7z M13 15h4v4h-4z',
  'M3 5h18v14H3z M3 17l6-6 5 5 3-3 4 4 M16 9h.1',
  'M3 5h18v14H3z M3 10h18 M7 15h4',
  'M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q6 3 0 6M18 14q4 1 4 6',
  'M2 12h5l3-8 4 16 3-8h5',
  'M4 13v-2a8 8 0 0 1 16 0v2M4 12h4v8H4z M16 12h4v8h-4z',
];
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function svg(tag, attrs) {
  const node = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
function icon(index) {
  const node = svg('svg', { viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': true });
  node.append(
    svg('path', {
      d: paths[index],
      stroke: 'currentColor',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      fill: 'none',
    }),
  );
  return node;
}
function notice(text, error = false) {
  $('#status').textContent = text;
  $('#status').classList.toggle('error', error);
}
async function api(route, method = 'GET', body) {
  const response = await fetch('/api/guilds/' + guild + '/' + route, {
    method,
    headers: {
      Authorization: 'Bearer ' + key,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: JSON.stringify(body),
    redirect: 'error',
    cache: 'no-store',
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      response.status === 401
        ? 'Check your guild ID and key.'
        : data.error || 'Request failed. Try again.',
    );
  }
  return route === 'card-preview' ? response.blob() : response.json();
}
async function run(fn) {
  const buttons = all('button');
  buttons.forEach((b) => (b.disabled = true));
  notice('');
  try {
    await fn();
  } catch (e) {
    notice(e.message, true);
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}
function show(id) {
  page = id;
  for (const button of all('nav button')) {
    const active = button.dataset.page === id;
    $('#' + button.dataset.page).hidden = !active;
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  $('#title').textContent = names[id];
  if (!$('#app').hidden && document.activeElement !== document.body) $('#title').focus();
  $('#kicker').textContent = demo ? 'Demo · Synthetic data' : 'Server administration';
  $('#save').hidden = !['modules', 'studio'].includes(id);
  if (id === 'studio') void run(preview);
}
all('nav button').forEach((button, i) => {
  button.prepend(icon(i));
  button.onclick = () => {
    notice('');
    show(button.dataset.page);
  };
});
const groups = {
  'Memberships & commands': [
    ['memberships', 'Create and extend memberships'],
    ['membershipCommand', 'Private membership lookup'],
    ['statsCommand', 'Server stats command'],
    ['moderation', 'Moderator timeouts'],
  ],
  'Community insights': [
    ['publicStats', 'Public server counts'],
    ['analytics', 'Daily analytics'],
    ['achievements', 'Achievements & milestones'],
  ],
  Leveling: [
    ['messageXp', 'Message XP'],
    ['messagePoints', 'XP per qualifying message', 'number'],
    ['voiceXp', 'Voice XP'],
    ['voicePoints', 'XP per voice minute', 'number'],
  ],
  'Temporary voice': [
    ['temporaryVoice', 'Join to create a room'],
    ['lobbyId', 'Voice lobby channel ID', 'text'],
    ['roomLimit', 'Capacity (0 for unlimited)', 'number'],
  ],
  Design: [
    ['welcome', 'Send welcome text'],
    ['cards', 'Attach a welcome card'],
    ['welcomeChannelId', 'Welcome channel ID', 'text'],
    ['welcomeText', 'Message · {user} and {server}', 'text'],
    ['headline', 'Card heading', 'text'],
    ['pattern', 'Artwork', 'select'],
    ['background', 'Background', 'color'],
    ['accent', 'Accent', 'color'],
  ],
};
function controls() {
  $('#groups').replaceChildren();
  $('#design').replaceChildren(el('h2', 'Welcome settings'));
  for (const [name, fields] of Object.entries(groups)) {
    const box = name === 'Design' ? $('#design') : el('article');
    if (name !== 'Design') {
      $('#groups').append(box);
      box.append(el('h2', name));
    }
    for (const [field, title, type] of fields) {
      const label = el('label', title, type ? 'field' : 'toggle'),
        input = el(type === 'select' ? 'select' : 'input');
      if (type === 'select') {
        for (const name of ['waves', 'orbit', 'plain'])
          input.add(new Option(name[0].toUpperCase() + name.slice(1), name));
      } else input.type = type || 'checkbox';
      input.name = field;
      if (type === 'number') {
        input.min = field === 'roomLimit' ? 0 : 1;
        input.max = field === 'roomLimit' ? 99 : 100;
      }
      if (type) input.value = state.modules[field];
      else input.checked = state.modules[field];
      input.oninput = () => {
        dirty = true;
        $('#save').textContent = 'Save changes';
        notice('Unsaved changes');
      };
      label.append(input);
      box.append(label);
    }
    if (name === 'Community insights')
      box.append(
        el(
          'p',
          'Analytics retain daily totals for 90 days. XP and milestones store member IDs and progress.',
          'hint',
        ),
      );
    if (name === 'Leveling')
      box.append(
        el(
          'p',
          'One message per minute. Voice requires two eligible members. Every 100 XP earns a level.',
          'hint',
        ),
      );
  }
}
function values() {
  const m = {};
  for (const input of all('#groups input,#design input,#design select')) {
    if (!input.reportValidity()) throw new Error('Check your settings.');
    m[input.name] =
      input.type === 'checkbox'
        ? input.checked
        : input.type === 'number'
          ? input.valueAsNumber
          : input.value.trim();
  }
  return m;
}
async function preview() {
  const blob = await api('card-preview', 'POST', values());
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(blob);
  $('#card').src = previewUrl;
  $('#card').hidden = false;
  $('#previewNote').textContent = 'Sample member · Mira. Save changes to use this design.';
}
function chart() {
  const key = $('#metric').value;
  const plot = $('#plot');
  plot.replaceChildren();
  $('#details').hidden = $('#metric').hidden = !days.length;
  if (!days.length) {
    $('#period').textContent = state
      ? 'Enable daily analytics in Modules to start collecting activity.'
      : 'Sign in with an administrator key to view daily activity.';
    return;
  }
  const data = days.map((day) => day[key]);
  const max = Math.max(4, Math.ceil(Math.max(...data) / 4) * 4);
  $('#period').textContent =
    `${data.reduce((a, b) => a + b, 0).toLocaleString()} total · Last 14 days · UTC`;
  const graph = svg('svg', { viewBox: '0 0 600 256', 'aria-hidden': true });
  for (let i = 0; i <= 4; i++) {
    const y = 210 - i * 48;
    const label = svg('text', { x: 42, y: y + 5, 'text-anchor': 'end' });
    label.textContent = Intl.NumberFormat('en', { notation: 'compact' }).format((max * i) / 4);
    graph.append(label, svg('line', { x1: 55, x2: 595, y1: y, y2: y, stroke: '#e4ebe7' }));
  }
  data.forEach((value, i) => {
    const x = 61 + i * 38,
      h = (192 * value) / max;
    const bar = svg('rect', {
      x,
      y: 210 - h,
      width: 25,
      height: h,
      rx: 6,
      fill: i === 13 ? '#cd702a' : '#25806a',
    });
    const title = svg('title', {});
    title.textContent = days[i].date + ' · ' + value;
    bar.append(title);
    graph.append(bar);
    if (i % 3 === 0) {
      const tick = svg('text', { x: x + 12, y: 242, 'text-anchor': 'middle' });
      tick.textContent = days[i].date.slice(5);
      graph.append(tick);
    }
  });
  plot.append(graph);
  $('tbody').replaceChildren(
    ...days.map((day) => {
      const row = el('tr');
      for (const k of ['date', 'messages', 'minutes', 'joins', 'leaves'])
        row.append(el('td', day[k]));
      return row;
    }),
  );
}
function display(data) {
  $('#name').textContent = data.name;
  $('#number').textContent = 'ID ' + guild;
  $('.avatar').textContent = data.name[0];
  $('#counters').replaceChildren();
  for (const [label, n, hint, i] of [
    ['Members', data.members, 'Total members', 4],
    ['Online', data.online, 'Including idle', 5],
    ['In voice', data.voice, 'Connected now', 6],
    ['Memberships', data.active, data.pending + ' changes pending', 3],
  ]) {
    const item = el('div', undefined, 'metric'),
      row = el('div', label, 'row');
    row.append(icon(i));
    item.append(row, el('strong', n.toLocaleString()), el('small', hint));
    $('#counters').append(item);
  }
  $('#totals').textContent =
    data.active + ' active subscriptions · ' + data.pending + ' changes pending';
  for (const button of all('[data-page=modules],[data-page=studio],#manage'))
    button.hidden = !state;
  $('#featured').replaceChildren();
  if (state) {
    for (const [field, name] of [
      ['messageXp', 'Message XP'],
      ['voiceXp', 'Voice XP'],
      ['temporaryVoice', 'Temporary voice'],
      ['cards', 'Welcome cards'],
      ['achievements', 'Milestones'],
    ]) {
      const on = state.modules[field],
        line = el('div', name, 'row');
      line.append(el('span', on ? 'On' : 'Off', on ? 'pill on' : 'pill'));
      $('#featured').append(line);
    }
    controls();
  } else
    $('#featured').append(
      el('p', 'Integration access · configuration requires an administrator key.'),
    );
  chart();
}
async function refresh() {
  const data = await api('summary');
  const [settings, history] = data.admin
    ? await Promise.all([api('settings'), api('analytics')])
    : [null, { days: [] }];
  state = settings;
  days = history.days;
  display(data);
  dirty = false;
}
async function openDashboard() {
  await refresh();
  $('#login').hidden = true;
  for (const section of all('header,nav,#app,.asidefoot')) section.hidden = false;
  $('#mode').textContent = demo ? 'Local demo' : state ? 'Administrator' : 'Integration';
  show('overview');
}
form.onsubmit = (event) => {
  event.preventDefault();
  guild = form.elements.guild.value;
  key = form.elements.key.value;
  form.elements.key.value = '';
  void run(async () => {
    try {
      await openDashboard();
    } catch (e) {
      key = undefined;
      throw e;
    }
  });
};
$('#metric').onchange = chart;
$('#preview').onclick = () => run(preview);
$('#manage').onclick = () => show('modules');
$('#save').onclick = () =>
  run(async () => {
    const draft = values();
    if ((draft.welcome || draft.cards) && !draft.welcomeChannelId)
      throw new Error('Enter a welcome channel ID in Welcome studio.');
    if (draft.temporaryVoice && !draft.lobbyId)
      throw new Error('Enter a voice lobby ID in Modules.');
    const result = await api('settings', 'PUT', { revision: state.revision, modules: draft });
    await refresh();
    if (page === 'studio') await preview();
    notice(
      result.commandsSynced
        ? 'Settings saved.'
        : 'Settings saved. Command registration failed. Check Discord permissions.',
      !result.commandsSynced,
    );
  });
function discard() {
  return !dirty || window.confirm('Discard unsaved changes?');
}
$('#sync').onclick = () => {
  if (discard() && window.confirm('Apply role changes to this server?'))
    void run(async () => {
      const { result: r } = await api('sync-memberships', 'POST');
      await refresh();
      notice(
        `Checked ${r.synced}, changed ${r.repaired}, pending ${r.pending}, failed ${r.failed}.`,
      );
    });
};
$('#refresh').onclick = () => {
  if (discard())
    void run(async () => {
      await refresh();
      if (page === 'studio') await preview();
      notice('Data refreshed.');
    });
};
$('#disconnect').onclick = () => {
  if (discard()) location.replace('/admin/');
};
window.addEventListener('pagehide', () => {
  key = undefined;
  form.reset();
  if (previewUrl) URL.revokeObjectURL(previewUrl);
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.replace('/admin/');
});
if (demo) {
  guild = '123456789012345678';
  key = 'demo';
  void run(openDashboard);
}
