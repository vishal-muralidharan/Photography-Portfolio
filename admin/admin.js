// The admin page: a sign in with a GitHub token, then 1 switch per flag. The list comes from feature-flags.js.
import { createClient } from './github.js';

const { repo, path, wait } = document.body.dataset;
const FLAGS = window.FeatureFlags.LIST;
const page = document.getElementById('page');

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name in node) node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

const signInError = (status) => ({
  401: 'GitHub does not know this token. It may have expired.',
  403: 'This token cannot change this site.',
  404: 'This token cannot open the repository of this site.',
}[status] || 'Could not reach GitHub. Check your connection.');

const saveError = (status) => ([401, 403, 404].includes(status)
  ? 'Not saved. The token needs "Contents: Read and write" for this repository.'
  : 'Not saved. Check your connection and try again.');

function showSignIn() {
  const token = el('input', { id: 'token', type: 'password', autocomplete: 'off', required: true });
  const error = el('p', { className: 'fa-error', role: 'alert' });
  const button = el('button', { className: 'fa-button fa-primary', type: 'submit' }, 'Sign in');
  const form = el('form', {}, el('label', { htmlFor: 'token' }, 'GitHub token'), token, error, button);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.textContent = '';
    button.disabled = true;
    try {
      const client = createClient({ repo, path, token: token.value.trim() });
      const login = await client.signIn();
      showFlags(client, login, await client.readFlags());
    } catch (caught) {
      error.textContent = signInError(caught.status);
      button.disabled = false;
    }
  });
  page.className = 'fa-page fa-login';
  page.replaceChildren(
    el('h1', {}, `${document.body.dataset.name} admin`),
    el('p', { className: 'fa-muted' }, 'Sign in to switch parts of the site on or off.'),
    form,
    el('details', {},
      el('summary', {}, 'How to get a token'),
      el('ol', {},
        el('li', {}, 'Open ', el('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener noreferrer' }, 'GitHub token settings'), '.'),
        el('li', {}, `Under "Only select repositories", choose ${repo}.`),
        el('li', {}, 'Under "Repository permissions", set Contents to "Read and write".')),
      el('p', { className: 'fa-muted' }, 'The token is not stored. A reload of this page signs you out.')),
    el('a', { href: '../' }, `Back to ${document.body.dataset.name}`),
  );
  token.focus();
}

function showFlags(client, login, saved) {
  let values = {};
  const setValues = (next) => {
    values = Object.fromEntries(FLAGS.map(({ key, default: fallback }) => [key, typeof next[key] === 'boolean' ? next[key] : fallback]));
  };
  setValues(saved);

  const status = el('p', { className: 'fa-status', role: 'status' });
  const count = el('span', { className: 'fa-muted' });
  const resetAll = el('button', { className: 'fa-button', type: 'button' }, 'Reset all');
  const search = el('input', { type: 'search', placeholder: 'Search flags', ariaLabel: 'Search flags' });
  const none = el('p', { hidden: true }, 'No flag matches this search.');
  const rows = [];
  const changed = () => FLAGS.filter((flag) => values[flag.key] !== flag.default);

  function update() {
    for (const { flag, toggle, tag } of rows) {
      toggle.setAttribute('aria-checked', values[flag.key]);
      toggle.textContent = values[flag.key] ? 'On' : 'Off';
      tag.hidden = values[flag.key] === flag.default;
    }
    count.textContent = changed().length ? `${changed().length} changed from the default` : 'All at their defaults';
    resetAll.disabled = changed().length === 0;
  }

  async function save(changes, done) {
    const buttons = [...rows.map(({ toggle }) => toggle), resetAll];
    buttons.forEach((button) => { button.disabled = true; });
    status.className = 'fa-status';
    status.textContent = 'Saving...';
    try {
      setValues(await client.saveFlags(changes, 'chore(content): change the feature flags'));
      status.textContent = `${done} The site shows it ${wait}.`;
    } catch (error) {
      status.className = 'fa-status fa-error';
      status.textContent = saveError(error.status);
    }
    buttons.forEach((button) => { button.disabled = false; });
    update();
  }

  const groups = [...new Set(FLAGS.map((flag) => flag.group))].map((group) => {
    const list = el('ul', { className: 'fa-list' }, ...FLAGS.filter((flag) => flag.group === group).map((flag) => {
      const tag = el('span', { className: 'fa-tag' }, 'changed');
      const toggle = el('button', { type: 'button', className: 'fa-switch', role: 'switch', 'aria-labelledby': `fa-${flag.key}`, 'aria-describedby': `fa-${flag.key}-about` });
      toggle.addEventListener('click', async () => {
        await save({ [flag.key]: !values[flag.key] }, `${flag.label} is now ${values[flag.key] ? 'off' : 'on'}.`);
        toggle.focus();
      });
      const row = el('li', {}, el('div', { className: 'fa-row' },
        el('div', {},
          el('strong', { id: `fa-${flag.key}` }, flag.label), tag,
          el('p', { id: `fa-${flag.key}-about`, className: 'fa-muted' }, flag.description),
          el('code', {}, flag.key)),
        toggle));
      rows.push({ flag, row, toggle, tag });
      return row;
    }));
    return el('section', { ariaLabel: group }, el('h3', {}, group), list);
  });

  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    for (const { flag, row } of rows) {
      row.hidden = !`${flag.label} ${flag.key} ${flag.description} ${flag.group}`.toLowerCase().includes(query);
    }
    groups.forEach((group) => { group.hidden = !group.querySelector('li:not([hidden])'); });
    none.hidden = rows.some(({ row }) => !row.hidden);
  });
  resetAll.addEventListener('click', () => {
    const flags = changed();
    if (!window.confirm(`Set ${flags.map((flag) => flag.label).join(', ')} back to the default?`)) return;
    save(Object.fromEntries(flags.map((flag) => [flag.key, flag.default])), 'All flags are at their defaults.');
  });

  const signOut = el('button', { className: 'fa-button', type: 'button' }, 'Sign out');
  signOut.addEventListener('click', showSignIn);
  page.className = 'fa-page';
  page.replaceChildren(
    el('header', { className: 'fa-header' },
      el('div', {}, el('h1', {}, `${document.body.dataset.name} admin`), el('p', { className: 'fa-muted' }, `${login} on GitHub`)), signOut),
    el('h2', {}, 'Feature flags'),
    el('p', { className: 'fa-muted' }, 'Each change is a commit. Turning a part off hides it for visitors. It stays in the files of the site, which are public.'),
    el('div', { className: 'fa-tools' }, search, count, resetAll), status, none, ...groups,
  );
  update();
}

showSignIn();
