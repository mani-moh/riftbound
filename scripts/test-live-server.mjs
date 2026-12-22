import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, mkdir, readFile, rename, rm, stat, symlink, writeFile } from 'node:fs/promises';
import test from 'node:test';
import { createLiveServer } from '../server/live-server.mjs';

const pairingToken = 'abcdefghijklmnopqrstuvwxyz_0123456789-ABCDEFG';
const publicOrigin = 'https://game.example';

async function fixture(t, { secureCookies = false, withStatus = false, origin = publicOrigin } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'riftbound-live-server-'));
  const releaseRoot = path.join(root, 'deploy');
  const release = path.join(releaseRoot, 'releases', 'release-one');
  const dataDir = path.join(root, 'private-data');
  await mkdir(release, { recursive: true });
  await mkdir(path.join(releaseRoot, 'assets'), { recursive: true });
  await writeFile(path.join(release, 'index.html'), '<!doctype html><title>Current release</title>');
  await writeFile(path.join(release, 'version.json'), JSON.stringify({ version: 'v1' }));
  if (withStatus) {
    await mkdir(path.join(release, 'status'), { recursive: true });
    await writeFile(path.join(release, 'status', 'index.html'), '<!doctype html><title>Current release</title>');
  }
  await symlink(release, path.join(releaseRoot, 'current'), 'dir');
  const server = await createLiveServer({
    releaseRoot,
    dataDir,
    pairingToken,
    secureCookies,
    publicOrigin: origin,
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  t.after(async () => {
    if (server.listening) {
      server.close();
      await once(server, 'close');
    }
    await rm(root, { recursive: true, force: true });
  });
  return { root, releaseRoot, release, dataDir, server, port };
}

function request(port, pathname, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: pathname, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks),
        text: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

function jsonBody(value) {
  return JSON.stringify(value);
}

function loginHeaders(token = pairingToken) {
  return {
    origin: publicOrigin,
    'content-type': 'application/json',
    'sec-fetch-site': 'same-origin',
  };
}

async function login(port) {
  const response = await request(port, '/api/session', {
    method: 'POST',
    headers: loginHeaders(),
    body: jsonBody({ token: pairingToken }),
  });
  assert.equal(response.status, 200, response.text);
  const cookie = response.headers['set-cookie']?.[0];
  assert.ok(cookie, 'successful pairing issues a session cookie');
  return cookie.split(';', 1)[0];
}

const validSave = {
  schemaVersion: 2,
  meta: { gameVersion: 'test' },
  data: { credits: 17, stash: { potion: 2 } },
};

test('pairs a browser session and round-trips a private versioned save', async (t) => {
  const { port } = await fixture(t, { secureCookies: true });

  assert.deepEqual(JSON.parse((await request(port, '/api/health')).text), { ok: true });
  const version = await request(port, '/api/version');
  assert.equal(version.status, 200);
  assert.deepEqual(JSON.parse(version.text), { version: 'v1' });
  assert.equal(version.headers['cache-control'], 'no-store');
  assert.deepEqual(JSON.parse((await request(port, '/api/session')).text), { authenticated: false });
  assert.equal((await request(port, '/api/save')).status, 401);

  const paired = await request(port, '/api/session', {
    method: 'POST',
    headers: loginHeaders(),
    body: jsonBody({ token: pairingToken }),
  });
  assert.equal(paired.status, 200, paired.text);
  assert.deepEqual(JSON.parse(paired.text), { authenticated: true });
  const setCookie = paired.headers['set-cookie']?.[0] ?? '';
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  assert.match(setCookie, /Secure/i);
  const cookie = setCookie.split(';', 1)[0];
  assert.ok(cookie);
  assert.deepEqual(JSON.parse((await request(port, '/api/session', { headers: { cookie } })).text), { authenticated: true });

  const empty = await request(port, '/api/save', { headers: { cookie } });
  assert.equal(empty.status, 200);
  assert.deepEqual(JSON.parse(empty.text), { revision: 0, save: null, updatedAt: null });

  const saved = await request(port, '/api/save', {
    method: 'PUT',
    headers: { cookie, origin: publicOrigin, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' },
    body: jsonBody({ baseRevision: 0, save: validSave }),
  });
  assert.equal(saved.status, 200, saved.text);
  assert.deepEqual(JSON.parse(saved.text), {
    revision: 1,
    save: validSave,
    updatedAt: JSON.parse(saved.text).updatedAt,
  });
  assert.ok(Number.isFinite(Date.parse(JSON.parse(saved.text).updatedAt)));
  assert.deepEqual(JSON.parse((await request(port, '/api/save', { headers: { cookie } })).text), JSON.parse(saved.text));
});

test('rejects stale concurrent writes and retains previous snapshots', async (t) => {
  const { port, dataDir } = await fixture(t);
  const cookie = await login(port);
  const headers = { cookie, origin: publicOrigin, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' };
  const [first, second] = await Promise.all([
    request(port, '/api/save', { method: 'PUT', headers, body: jsonBody({ baseRevision: 0, save: validSave }) }),
    request(port, '/api/save', { method: 'PUT', headers, body: jsonBody({ baseRevision: 0, save: { ...validSave, data: { credits: 22, stash: {} } } }) }),
  ]);
  assert.deepEqual([first.status, second.status].sort(), [200, 409]);
  const saved = JSON.parse((first.status === 200 ? first : second).text);
  assert.equal(saved.revision, 1);
  assert.deepEqual(JSON.parse((await request(port, '/api/save', { headers: { cookie } })).text), saved);

  const next = await request(port, '/api/save', {
    method: 'PUT', headers,
    body: jsonBody({ baseRevision: 1, save: validSave }),
  });
  assert.equal(next.status, 200, next.text);
  const history = await import('node:fs/promises').then(({ readdir }) => readdir(path.join(dataDir, 'history')));
  assert.ok(history.length >= 1, 'the prior good save is snapshotted');
  assert.ok(history.length <= 20, 'history retention is bounded at 20 snapshots');
});

test('persists a hashed private session across server restart', async (t) => {
  const { releaseRoot, dataDir, root, server, port } = await fixture(t);
  const cookie = await login(port);
  const hashes = JSON.parse(await readFile(path.join(dataDir, 'sessions.json'), 'utf8'));
  assert.equal(hashes.length, 1);
  assert.match(hashes[0], /^[a-f0-9]{64}$/);
  assert.ok(!hashes.includes(cookie.split('=', 2)[1]));
  assert.equal((await stat(path.join(dataDir, 'sessions.json'))).mode & 0o777, 0o600);
  server.close();
  await once(server, 'close');

  const restarted = await createLiveServer({ releaseRoot, dataDir, pairingToken, secureCookies: false, publicOrigin });
  restarted.listen(0, '127.0.0.1');
  await once(restarted, 'listening');
  const restartedPort = restarted.address().port;
  t.after(async () => {
    if (restarted.listening) {
      restarted.close();
      await once(restarted, 'close');
    }
    await rm(root, { recursive: true, force: true });
  });
  assert.deepEqual(JSON.parse((await request(restartedPort, '/api/session', { headers: { cookie } })).text), { authenticated: true });
});

test('recovers pairing persistence queue after a transient session-store write failure', async (t) => {
  const { port, dataDir } = await fixture(t);
  const sessionFile = path.join(dataDir, 'sessions.json');
  await mkdir(sessionFile);
  const failed = await request(port, '/api/session', {
    method: 'POST', headers: loginHeaders(), body: jsonBody({ token: pairingToken }),
  });
  assert.equal(failed.status, 500);
  await rm(sessionFile, { recursive: true });
  const recovered = await request(port, '/api/session', {
    method: 'POST', headers: loginHeaders(), body: jsonBody({ token: pairingToken }),
  });
  assert.equal(recovered.status, 200, recovered.text);
});

test('version polling follows the current release and refuses escaping version symlinks', async (t) => {
  const { port, releaseRoot, root } = await fixture(t);
  const second = path.join(releaseRoot, 'releases', 'release-two');
  await mkdir(second, { recursive: true });
  await writeFile(path.join(second, 'version.json'), JSON.stringify({ version: 'v2' }));
  await symlink(second, path.join(releaseRoot, 'current-next'), 'dir');
  await rename(path.join(releaseRoot, 'current-next'), path.join(releaseRoot, 'current'));
  const updated = await request(port, '/api/version');
  assert.equal(updated.status, 200);
  assert.deepEqual(JSON.parse(updated.text), { version: 'v2' });
  assert.equal(updated.headers['cache-control'], 'no-store');

  await writeFile(path.join(root, 'outside-version.json'), JSON.stringify({ version: 'private' }));
  await symlink(path.join(root, 'outside-version.json'), path.join(second, 'unsafe-version.json'));
  await rm(path.join(second, 'version.json'));
  await symlink(path.join(second, 'unsafe-version.json'), path.join(second, 'version.json'));
  const unsafe = await request(port, '/api/version');
  assert.equal(unsafe.status, 404);
  assert.equal(unsafe.headers['cache-control'], 'no-store');
});

test('enforces pairing, origin, content type, body size, and save schema', async (t) => {
  const { port } = await fixture(t);
  const wrongToken = await request(port, '/api/session', {
    method: 'POST', headers: loginHeaders(), body: jsonBody({ token: 'not-the-pairing-token' }),
  });
  assert.equal(wrongToken.status, 401);

  const crossOrigin = await request(port, '/api/session', {
    method: 'POST', headers: { ...loginHeaders(), origin: 'https://attacker.example' }, body: jsonBody({ token: pairingToken }),
  });
  assert.equal(crossOrigin.status, 403);
  const crossSite = await request(port, '/api/session', {
    method: 'POST', headers: { ...loginHeaders(), 'sec-fetch-site': 'cross-site' }, body: jsonBody({ token: pairingToken }),
  });
  assert.equal(crossSite.status, 403);

  const cookie = await login(port);
  const baseHeaders = { cookie, origin: publicOrigin, 'sec-fetch-site': 'same-origin' };
  assert.equal((await request(port, '/api/save', {
    method: 'PUT', headers: { ...baseHeaders, 'content-type': 'text/plain' }, body: '{}',
  })).status, 415);
  assert.equal((await request(port, '/api/save', {
    method: 'PUT', headers: { ...baseHeaders, 'content-type': 'application/json' }, body: '{',
  })).status, 400);
  for (const save of [
    { schemaVersion: 1, meta: {}, data: { credits: 0, stash: {} } },
    { schemaVersion: 2, meta: [], data: { credits: 0, stash: {} } },
    { schemaVersion: 2, meta: {}, data: { credits: -1, stash: {} } },
    { schemaVersion: 2, meta: {}, data: { credits: Infinity, stash: {} } },
    { schemaVersion: 2, meta: {}, data: { credits: 0, stash: [] } },
  ]) {
    const invalid = await request(port, '/api/save', {
      method: 'PUT', headers: { ...baseHeaders, 'content-type': 'application/json' },
      body: jsonBody({ baseRevision: 0, save }),
    });
    assert.equal(invalid.status, 400, invalid.text);
  }

  const tooLarge = await request(port, '/api/save', {
    method: 'PUT', headers: { ...baseHeaders, 'content-type': 'application/json' },
    body: `${jsonBody({ baseRevision: 0, save: validSave })}${' '.repeat(1024 * 1024)}`,
  });
  assert.equal(tooLarge.status, 413);
});

test('rejects cross-site mutations even without a configured public origin', async (t) => {
  const { port } = await fixture(t, { origin: null });
  const cookie = await login(port);
  const response = await request(port, '/api/save', {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' },
    body: jsonBody({ baseRevision: 0, save: validSave }),
  });
  assert.equal(response.status, 403);
});

test('rate-limits failed pairing attempts', async (t) => {
  const { port } = await fixture(t);
  let last;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    last = await request(port, '/api/session', {
      method: 'POST', headers: loginHeaders('wrong'), body: jsonBody({ token: 'wrong' }),
    });
  }
  assert.equal(last.status, 429);
});

test('serves only contained release files with correct cache and compression headers', async (t) => {
  const { port, releaseRoot, release, root } = await fixture(t, { withStatus: true });
  await writeFile(path.join(release, 'style.css'), 'body { color: red; }');
  await writeFile(path.join(release, 'app-abcdef12.js'), 'console.log("release");');
  await writeFile(path.join(release, 'app-abcdef12.js.br'), 'brotli bytes');
  await mkdir(path.join(releaseRoot, 'assets'), { recursive: true });
  await writeFile(path.join(releaseRoot, 'assets', 'shared-12345678.css'), '/* shared */');
  await writeFile(path.join(releaseRoot, 'assets', 'industrial-storage-cart.glb'), 'stable asset');
  for (const name of ['index-XbrMMCTh.js', 'index-CNa8YNq9.css']) {
    await writeFile(path.join(releaseRoot, 'assets', name), 'vite hashed asset');
  }
  await mkdir(path.join(release, 'src'), { recursive: true });
  await writeFile(path.join(release, 'src', 'secret.js'), 'source must not leak');
  await writeFile(path.join(root, 'outside.txt'), 'outside secret');
  await symlink(path.join(root, 'outside.txt'), path.join(release, 'escape.txt'));

  const index = await request(port, '/');
  assert.equal(index.status, 200);
  assert.match(index.headers['content-type'], /text\/html/);
  assert.match(index.headers['cache-control'], /no-cache/);
  assert.equal((await request(port, '/status/')).text, index.text);
  assert.match((await request(port, '/style.css')).headers['content-type'], /text\/css/);
  assert.match((await request(port, '/style.css')).headers['cache-control'], /no-cache/);
  const shared = await request(port, '/assets/shared-12345678.css');
  assert.equal(shared.status, 200);
  assert.match(shared.headers['cache-control'], /immutable/);
  const stableAsset=await request(port, '/assets/industrial-storage-cart.glb');
  assert.equal(stableAsset.status, 200);
  assert.match(stableAsset.headers['cache-control'], /no-cache/);
  for (const name of ['index-XbrMMCTh.js', 'index-CNa8YNq9.css']) {
    const asset = await request(port, '/assets/' + name);
    assert.equal(asset.status, 200);
    assert.match(asset.headers['cache-control'], /immutable/, name);
  }
  const compressed = await request(port, '/app-abcdef12.js', { headers: { 'accept-encoding': 'br' } });
  assert.equal(compressed.status, 200);
  assert.equal(compressed.headers['content-encoding'], 'br');
  assert.equal(compressed.body.toString(), 'brotli bytes');
  assert.match(compressed.headers.vary, /Accept-Encoding/i);

  for (const hidden of ['/src/secret.js', '/data/save.json', '/.git/config', '/.env', '/escape.txt', '/missing.js', '/directory/']) {
    assert.equal((await request(port, hidden)).status, 404, hidden);
  }
  const traversal = await request(port, '/assets/%2e%2e/%2e%2e/outside.txt');
  assert.ok([400, 404].includes(traversal.status), traversal.text);
  assert.equal((await request(port, '/api/not-a-route')).status, 404);
});

test('never exposes source, data, hidden targets or escaping compressed symlinks', async (t) => {
  const { port, release, root } = await fixture(t);
  await writeFile(path.join(root, 'outside.txt'), 'private outside data');
  for (const folder of ['source', 'server', 'scripts', 'data', '.private']) {
    await mkdir(path.join(release, folder), { recursive: true });
    await writeFile(path.join(release, folder, 'private.js'), 'private source');
    assert.equal((await request(port, `/${folder}/private.js`)).status, 404, folder);
  }
  await writeFile(path.join(release, 'entry.ts'), 'private typescript');
  await writeFile(path.join(release, 'entry.js.map'), '{"sourcesContent":["private source"]}');
  await symlink(path.join(release, 'entry.ts'), path.join(release, 'alias-source.js'));
  await symlink(path.join(release, 'entry.js.map'), path.join(release, 'alias-map.js'));
  await symlink(path.join(release, '.private', 'private.js'), path.join(release, 'alias.js'));
  for (const url of ['/entry.ts', '/entry.js.map', '/alias-source.js', '/alias-map.js', '/alias.js', '/.private/private.js', '/%2e%2e/outside.txt', '/source/../index.html']) {
    assert.ok([400, 404].includes((await request(port, url)).status), url);
  }
  await writeFile(path.join(release, 'app.js'), 'public app');
  await writeFile(path.join(release, 'app.js.br'), 'public compressed app');
  await writeFile(path.join(release, 'app2.js'), 'public app');
  await symlink(path.join(release, 'entry.ts'), path.join(release, 'app2.js.br'));
  for (const url of ['/entry.ts', '/entry.js.map', '/alias-source.js', '/alias-map.js', '/alias.js', '/.private/private.js', '/%2e%2e/outside.txt', '/source/../index.html']) {
    assert.ok([400, 404].includes((await request(port, url)).status), url);
  }
  const compressedAlias = await request(port, '/app2.js', { headers: { 'accept-encoding': 'br' } });
  assert.equal(compressedAlias.status, 404, 'compressed sidecars may not resolve to source files');
});

test('validates pairing token configuration before starting', async () => {
  await assert.rejects(createLiveServer({
    releaseRoot: '/tmp/release', dataDir: '/tmp/data', pairingToken: 'short',
  }), /pairingToken/i);
});
