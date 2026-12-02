// Beveiligingskoppen: de CSP staat op elke pagina, en het inline script in index.html draagt de nonce van dat verzoek.
// Start de echte server met een lege, tijdelijke datamap op een vrije poort.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanGroup } from '../lib/engine.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// Start de server en wacht tot hij antwoordt.
async function startServer() {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const data = mkdtempSync(path.join(tmpdir(), 'gc-csp-'));
  const proc = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', GYMCOACH_DATA: data, SPEEDIANCE_BIN: '/bin/false' }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    try { await fetch(base + '/api/auth/status'); return { base, proc }; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  proc.kill(); throw new Error('server start niet');
}

test('supersetletter: letters en cijfers blijven, de rest is geen superset', () => {
  assert.equal(cleanGroup('A'), 'A');
  assert.equal(cleanGroup(' B '), 'B');
  assert.equal(cleanGroup('Z1733130000000'), 'Z1733130000000');
  assert.equal(cleanGroup('<img src=x onerror=alert(1)>'), null);
  assert.equal(cleanGroup('A"'), null);
  assert.equal(cleanGroup(''), null);
  assert.equal(cleanGroup(null), null);
});

test('CSP met nonce op de pagina en op de API', async () => {
  const { base, proc } = await startServer();
  try {
    const r = await fetch(base + '/');
    const html = await r.text();
    const csp = r.headers.get('content-security-policy');
    assert.ok(csp, 'CSP-header ontbreekt');
    const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
    assert.ok(nonce, 'nonce ontbreekt in de CSP');
    assert.match(csp, /script-src 'self' 'nonce-/);
    assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.ok(html.includes(`<script nonce="${nonce}">`), 'inline script heeft de nonce niet');
    assert.ok(!/<script>/.test(html), 'inline script zonder nonce');
    assert.ok(!/\son[a-z]+=/.test(html), 'inline event-handler in index.html');
    assert.equal(r.headers.get('referrer-policy'), 'same-origin');
    // elke keer een andere nonce
    const r2 = await fetch(base + '/');
    assert.notEqual(r2.headers.get('content-security-policy'), csp);
    // ook de API heeft de koppen
    const a = await fetch(base + '/api/auth/status');
    assert.ok(a.headers.get('content-security-policy'));
    assert.equal(a.headers.get('x-frame-options'), 'DENY');
  } finally { proc.kill(); }
});
