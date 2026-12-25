// Reads and saves the flags as a file in the GitHub repository of this site. The host publishes every commit on main.

const API = 'https://api.github.com';
const PREFIX = 'window.SAVED_FLAGS = ';
const HEAD = '// Written by the admin page (/admin/). Only true and false.\n';

export const writeFile = (flags) => `${HEAD}${PREFIX}${JSON.stringify(flags, null, 2)};\n`;

export function readFile(text) {
  const start = text.indexOf(PREFIX);
  if (start === -1) throw new Error('The flags file has an unknown form.');
  return JSON.parse(text.slice(start + PREFIX.length).trim().replace(/;$/, ''));
}

const encode = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const decode = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, '')), (letter) => letter.charCodeAt(0)));

/**
 * The token stays in this function. It is never stored, so a reload signs out.
 *
 * @param {{ repo: string, path: string, branch?: string, token: string, fetch?: typeof fetch }} options
 */
export function createClient({ repo, path, branch = 'main', token, fetch = globalThis.fetch.bind(globalThis) }) {
  async function request(url, options = {}) {
    const response = await fetch(`${API}${url}`, {
      ...options,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
    });
    if (response.ok) return response.json();
    const error = new Error(`GitHub answered ${response.status}.`);
    error.status = response.status;
    throw error;
  }

  async function load() {
    const file = await request(`/repos/${repo}/contents/${path}?ref=${branch}`);
    return { sha: file.sha, flags: readFile(decode(file.content)) };
  }

  return {
    /** Fails for a wrong token and for an account that cannot change this repository. */
    async signIn() {
      const [user, repository] = await Promise.all([request('/user'), request(`/repos/${repo}`)]);
      if (!repository.permissions?.push) throw Object.assign(new Error('No write access.'), { status: 403 });
      return user.login;
    },
    async readFlags() {
      return (await load()).flags;
    },
    /** Starts from the file as it is now, so a change from another tab is kept. */
    async saveFlags(changes, message) {
      for (let attempt = 1; ; attempt += 1) {
        const { sha, flags } = await load();
        const next = { ...flags, ...changes };
        try {
          await request(`/repos/${repo}/contents/${path}`, {
            method: 'PUT',
            body: JSON.stringify({ message, branch, sha, content: encode(writeFile(next)) }),
          });
          return next;
        } catch (error) {
          // Someone else saved in between: read it again, once
          if (error.status !== 409 || attempt === 2) throw error;
        }
      }
    },
  };
}
