// Run with: node --test tests/*.test.mjs
// The flags and the admin page have no build step and no packages, so these tests have none either.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { createClient, readFile, writeFile } from '../admin/github.js';

const FLAGS_JS = 'assets/js/feature-flags.js';
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

/** Runs feature-flags.js as a page would, with these saved flags. */
function page(saved, pathname = '/') {
  const styles = [];
  const window = { SAVED_FLAGS: saved, location: { pathname, replace: (url) => { window.location.goneTo = url; } } };
  const document = { createElement: () => ({ textContent: '' }), head: { append: (style) => styles.push(style.textContent) } };
  vm.runInNewContext(read(FLAGS_JS), { window, document });
  return { ...window.FeatureFlags, css: styles.join('\n'), goneTo: window.location.goneTo };
}

const { LIST } = page();
const keys = LIST.map(({ key }) => key);
const off = (...names) => Object.fromEntries(names.map((name) => [name, false]));

test('every listed flag is checked, and every checked flag is listed', () => {
  const files = ['index.html', 'assets/js/feature-flags.js', 'assets/js/hero.js', 'assets/js/album.js',
    ...readdirSync(new URL('../assets/pages/', import.meta.url)).map((name) => `assets/pages/${name}`)];
  const text = files.map(read).join('\n');
  const used = new Set([...text.matchAll(/data-flag="([A-Za-z]+)"|isEnabled\('(\w+)'\)/g)].map((match) => match[1] || match[2]));
  used.delete('yourKey');
  assert.deepEqual([...used].sort(), [...keys].sort());
  assert.equal(new Set(keys).size, keys.length);
  for (const flag of LIST) assert.ok(flag.label && flag.group && flag.description && typeof flag.default === 'boolean', flag.key);
});

test('the saved file on disk can be read', () => {
  const saved = readFile(read('assets/js/flags.saved.js'));
  for (const [key, value] of Object.entries(saved)) assert.equal(typeof value, 'boolean', key);
});

test('the defaults count for what was never saved, is not true or false, or is unknown', () => {
  for (const saved of [undefined, {}, { [keys[0]]: 'false', other: false }]) {
    const { isEnabled, css } = page(saved);
    assert.ok(LIST.every(({ key, default: value }) => isEnabled(key) === value));
    assert.equal(css, '');
  }
});

test('an album that is off is hidden, and its pages go to the home page', () => {
  assert.match(page(off('albumGoa')).css, /^\[data-flag="albumGoa"\] \{ display: none !important; \}$/);
  for (const name of ['goa', 'goa.html', 'goa-coast.html']) {
    assert.equal(page(off('albumGoa'), `/assets/pages/${name}`).goneTo, '../../index.html');
  }
  assert.equal(page(off('albumGoa'), '/assets/pages/birds.html').goneTo, undefined);
  assert.equal(page(off('albumGoa')).isAlbumEnabled('goa-coast'), false);
  assert.equal(page(off('albumGoa')).isAlbumEnabled('kerala'), true);
});

test('every album has a flag', () => {
  const albums = vm.runInNewContext(`${read('assets/js/data.js')}; AlbumsData.map(({ id }) => id)`, {});
  assert.deepEqual([...albums].map((id) => `album${id[0].toUpperCase()}${id.slice(1)}`).sort(), [...keys].filter((key) => key.startsWith('album')).sort());
});

test('without any album the section and its link are gone', () => {
  assert.match(page(off(...keys.filter((key) => key.startsWith('album')))).css, /#albums \{ display: none/);
});

// The admin page

/** A small stand-in for GitHub. */
function github({ flags = {}, push = true, status = {}, conflicts = 0 } = {}) {
  const state = { text: writeFile(flags), sha: 1, commits: [], conflicts };
  const answer = (code, body = {}) => ({ ok: code < 400, status: code, json: async () => body });
  const fetch = async (url, { method = 'GET', headers, body }) => {
    assert.ok(url.startsWith('https://api.github.com/'));
    assert.equal(headers.Authorization, 'Bearer made-up');
    const path = new URL(url).pathname;
    if (status[path]) return answer(status[path]);
    if (path === '/user') return answer(200, { login: 'owner' });
    if (path === '/repos/me/site') return answer(200, { permissions: { push } });
    if (method === 'GET') return answer(200, { sha: state.sha, content: Buffer.from(state.text).toString('base64') });
    const sent = JSON.parse(body);
    if (state.conflicts > 0) {
      state.conflicts -= 1;
      state.sha += 1;
      state.text = writeFile({ ...readFile(state.text), fromAnotherTab: true });
    }
    if (sent.sha !== state.sha) return answer(409);
    state.sha += 1;
    state.text = Buffer.from(sent.content, 'base64').toString('utf8');
    state.commits.push([sent.branch, sent.message]);
    return answer(200);
  };
  return { state, client: createClient({ repo: 'me/site', path: 'flags.js', token: 'made-up', fetch }) };
}

test('signs in only with write access', async () => {
  assert.equal(await github().client.signIn(), 'owner');
  await assert.rejects(github({ push: false }).client.signIn(), { status: 403 });
  await assert.rejects(github({ status: { '/user': 401 } }).client.signIn(), { status: 401 });
});

test('a change is 1 commit on main and keeps the other flags', async () => {
  const { state, client } = github({ flags: { a: false } });
  assert.deepEqual(await client.saveFlags({ b: true }, 'message'), { a: false, b: true });
  assert.deepEqual(readFile(state.text), { a: false, b: true });
  assert.deepEqual(state.commits, [['main', 'message']]);
});

test('a change from another tab is kept, and a second conflict is an error', async () => {
  const { state, client } = github({ conflicts: 1 });
  await client.saveFlags({ b: false }, 'message');
  assert.deepEqual(readFile(state.text), { fromAnotherTab: true, b: false });
  await assert.rejects(github({ conflicts: 9 }).client.saveFlags({ b: false }, 'm'), { status: 409 });
});

test('the admin page runs nothing from another site and can only talk to GitHub', () => {
  const html = read('admin/index.html');
  assert.match(html, /default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src https:\/\/api\.github\.com;/);
  assert.doesNotMatch(html, /(src|href)="(https?:)?\/\//);
  assert.doesNotMatch(read('admin/admin.js') + read('admin/github.js'), /localStorage|sessionStorage|document\.cookie|innerHTML/);
});
