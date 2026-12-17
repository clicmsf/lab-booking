import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { request as sharedRequest } from '../public/session-client.mjs';

const loginScript = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const loginPage = readFileSync(new URL('../public/login.html', import.meta.url), 'utf8');

test('R1: password sign-in uses the shared request helper', () => {
  assert.match(loginPage, /<script\s+type="module"\s+src="\/app\.js"\s+defer><\/script>/);
  assert.match(loginScript, /import\s+\{\s*request\s*\}\s+from\s+['"]\.\/session-client\.mjs['"]/);
  assert.doesNotMatch(loginScript, /\bfetch\s*\(/);
  assert.match(loginScript, /request\(['"]\/api\/login['"],\s*\{\s*redirectOnUnauthorized:\s*false/);
});

const eventsScript = readFileSync(new URL('../public/events-client.mjs', import.meta.url), 'utf8')
  .replace(/^import .*;\s*$/gm, '');

function makeElement(tagName = 'DIV') {
  const listeners = new Map();
  return {
    tagName,
    children: [],
    listeners,
    dataset: {},
    attributes: {},
    disabled: false,
    hidden: false,
    addEventListener(name, callback) { listeners.set(name, callback); },
    listener(name) { return listeners.get(name); },
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; },
    querySelectorAll(selector) {
      const descendants = this.children.flatMap((child) => [child, ...child.querySelectorAll(selector)]);
      return selector === 'button' ? descendants.filter((child) => child.tagName === 'BUTTON') : [];
    },
    querySelector() { return null; },
    focus() {},
  };
}

function mountEventsClient(request) {
  const nodes = new Map(['#events', '#message', '#error', '#retry', '#logout', '#poster-panel']
    .map((selector) => [selector, makeElement(selector === '#retry' || selector === '#logout' ? 'BUTTON' : 'DIV')]));
  const context = {
    document: {
      querySelector: (selector) => nodes.get(selector) ?? null,
      createElement: (tagName) => makeElement(tagName.toUpperCase()),
    },
    location: { search: '', pathname: '/events' },
    URLSearchParams,
    history: { replaceState() {} },
    createEventEditor: () => ({ addControls() {} }),
    request,
    window: { location: { assign() {} } },
  };
  runInNewContext(`${eventsScript}\nglobalThis.__refresh = refresh.listeners.get('click');`, context);
  return { ...Object.fromEntries(nodes), refreshEvents: context.__refresh };
}

test('R2: a timed out event request releases the loading controls', { timeout: 1_000 }, async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (_path, { signal } = {}) => new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  try {
    const request = (path, options = {}) => sharedRequest(path, { ...options, timeoutMs: 10 });
    const ui = mountEventsClient(request);
    await delay(50);
    assert.equal(ui['#events'].getAttribute('aria-busy'), 'false');
    assert.equal(ui['#retry'].disabled, false);
    assert.equal(ui['#error'].hidden, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('R7: a failed refresh removes stale event controls', async () => {
  let eventReads = 0;
  const request = async (path) => {
    if (path === '/api/events') {
      eventReads += 1;
      if (eventReads > 1) throw new Error('Temporary refresh failure');
      return { events: [{ id: 1, date: new Date(Date.now() + 86_400_000).toISOString(),
        title: 'Test event', club: 'Test club', location: 'Online', free_places: 1 }] };
    }
    if (path === '/api/registrations') return { registrations: [] };
    if (path === '/api/me') return { user: { role: 'member' } };
    throw new Error(`Unexpected request: ${path}`);
  };
  const ui = mountEventsClient(request);
  await delay(0);
  assert.equal(ui['#events'].children.length, 1);
  await ui.refreshEvents();
  assert.equal(ui['#events'].children.length, 0);
});
