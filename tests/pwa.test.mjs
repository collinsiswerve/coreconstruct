import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleLoader } from './helpers.mjs';

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'public/manifest.webmanifest'), 'utf8'));
const origin = 'https://pilot.example';

test('install metadata has a stable identity and real Android-sized opaque PNG icons', () => {
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.notEqual(manifest.prefer_related_applications, true);
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(item => item.sizes === `${size}x${size}` && item.purpose === 'any');
    assert.ok(icon, `${size}px Android icon`);
    assert.equal(icon.type, 'image/png');
  }
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    const url = new URL(icon.src, origin);
    assert.equal(url.origin, origin);
    const png = readFileSync(resolve(root, 'public', url.pathname.slice(1)));
    assert.deepEqual(png.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const [width, height] = icon.sizes.split('x').map(Number);
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    assert.equal(png[25], 2, 'RGB icons have no transparent pixels');
  }
});

test('the rendered layout requests one manifest with sign-in credentials', async () => {
  const { default: Layout, metadata } = await moduleLoader()('app/layout.tsx');
  const html = renderToStaticMarkup(React.createElement(Layout, null, 'Workspace'));
  const links = html.match(/<link\b[^>]*rel="manifest"[^>]*>/g) || [];
  assert.equal(links.length, 1);
  assert.match(links[0], /crossorigin="use-credentials"/i);
  assert.match(links[0], /href="\/manifest\.webmanifest\?v=3"/);
  assert.equal(metadata.manifest, undefined, 'framework metadata must not add an uncredentialed duplicate');
});

function workerFixture() {
  const handlers = new Map(), stores = new Map(), requests = [];
  let online = true, storage = true, networkResponse;
  const key = input => new URL(typeof input === 'string' ? input : input.url, origin).href;
  const store = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const rows = stores.get(name);
    return {
      async put(input, response) { rows.set(key(input), response.clone()); },
      async match(input) { return rows.get(key(input))?.clone(); },
      async delete(input) { return rows.delete(key(input)); },
    };
  };
  const caches = {
    async open(name) { if (!storage) throw Error('Storage unavailable'); return store(name); },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
    async match(input) {
      for (const name of stores.keys()) { const response = await store(name).match(input); if (response) return response; }
    },
  };
  const self = { location: { origin }, addEventListener(type, callback) { handlers.set(type, callback); }, skipWaiting() {}, clients: { async claim() {} } };
  vm.runInNewContext(readFileSync(resolve(root, 'public/sw.js'), 'utf8'), {
    self, caches, Request, Response, URL,
    fetch: async request => {
      requests.push(request);
      if (!online) throw Error('Offline');
      if (networkResponse) return networkResponse.clone();
      const path = new URL(request.url).pathname;
      if (path.endsWith('.webmanifest')) return new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/manifest+json' } });
      return new Response('Static bytes', { headers: { 'Content-Type': path.endsWith('.png') ? 'image/png' : 'image/svg+xml' } });
    },
  });
  return {
    requests, stores, store,
    setOnline(value) { online = value; },
    setStorage(value) { storage = value; },
    setResponse(value) { networkResponse = value; },
    async lifecycle(type) { let completion; handlers.get(type)({ waitUntil(value) { completion = value; } }); await completion; },
    async fetch(path, method = 'GET') {
      let response;
      handlers.get('fetch')({ request: new Request(new URL(path, origin), { method }), respondWith(value) { response = value; } });
      return await response;
    },
  };
}

test('worker installation fetches icon and manifest files with credentials and removes stale shell caches', async () => {
  const worker = workerFixture();
  await worker.store('coreconstruct-shell-v2').put('/manifest.webmanifest', new Response('Old install file'));
  await worker.store('unrelated-cache').put('/unrelated', new Response('Keep'));
  await worker.lifecycle('install');
  assert.ok(worker.requests.some(request => request.url.endsWith('/icons/app-512.png')));
  assert.ok(worker.requests.every(request => request.credentials === 'include'));
  await worker.lifecycle('activate');
  assert.equal(worker.stores.has('coreconstruct-shell-v2'), false);
  assert.equal(worker.stores.has('unrelated-cache'), true);
  assert.ok((await worker.store('coreconstruct-shell-v3').match('/manifest.webmanifest')).ok);
});

test('install metadata refreshes over the network and remains available as a valid offline copy', async () => {
  const worker = workerFixture();
  await worker.store('coreconstruct-shell-v3').put('/manifest.webmanifest?v=3', new Response('{"name":"Old"}', { headers: { 'Content-Type': 'application/json' } }));
  const online = await worker.fetch('/manifest.webmanifest?v=3');
  assert.equal((await online.json()).name, manifest.name);
  assert.equal(worker.requests[0].credentials, 'include');
  assert.equal(worker.requests[0].cache, 'no-cache');
  worker.setOnline(false);
  const offline = await worker.fetch('/manifest.webmanifest?v=3');
  assert.deepEqual(await offline.json(), manifest);
});

test('an authentication page cannot poison the cached install metadata', async () => {
  const worker = workerFixture();
  const cache = worker.store('coreconstruct-shell-v3');
  await cache.put('/manifest.webmanifest?v=3', new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } }));
  worker.setResponse(new Response('<html>Sign in required</html>', { headers: { 'Content-Type': 'text/html' } }));
  const response = await worker.fetch('/manifest.webmanifest?v=3');
  assert.match(await response.text(), /Sign in required/);
  assert.equal(await cache.match('/manifest.webmanifest?v=3'), undefined);
  await worker.lifecycle('install');
  assert.equal(await cache.match('/icons/app-192.png'), undefined);
});

test('private APIs, documents, account routes and writes bypass the service-worker cache', async () => {
  const worker = workerFixture();
  for (const path of ['/api/workspace', '/api/files/secret', '/client/project', '/portal/token', '/receipts/id', '/join/token', '/signin-with-chatgpt', '/signout-with-chatgpt', '/callback']) {
    assert.equal(await worker.fetch(path), undefined, path);
  }
  assert.equal(await worker.fetch('/manifest.webmanifest', 'POST'), undefined);
  assert.equal(await worker.fetch('https://another.example/manifest.webmanifest'), undefined);
  assert.equal(worker.requests.length, 0);
});

test('manifest delivery still works online when browser cache storage is unavailable', async () => {
  const worker = workerFixture();
  worker.setStorage(false);
  const response = await worker.fetch('/manifest.webmanifest?v=3');
  assert.deepEqual(await response.json(), manifest);
  worker.setOnline(false);
  assert.equal((await worker.fetch('/manifest.webmanifest?v=3')).status, 503);
});
