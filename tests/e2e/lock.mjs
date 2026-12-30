// lock.mjs — a locked build: the bytes come out only with a login, in Node and through the form in Chromium.
//   node tests/e2e/lock.mjs
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unlock } from '../../runtime/lock.js';
import { lockSite, loginsOf } from '../../tools/lock.mjs';
import { serve, launch } from './lib.mjs';

const logins = loginsOf('Mutinta:a long enough password\n\n bursar : another: with colons \n');
assert.deepEqual(logins.map((l) => l.name), ['Mutinta', 'bursar']);
assert.throws(() => loginsOf('a:short'), /shorter/);
assert.throws(() => loginsOf('no colon at all here'), /name:password/);
assert.throws(() => loginsOf(''), /no login/);

const dir = await mkdtemp(join(tmpdir(), 'lock-'));
const secret = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]);            // the smallest module there is
await cp(fileURLToPath(new URL('../../runtime', import.meta.url)), join(dir, 'runtime'), { recursive: true });
await writeFile(join(dir, 'App.wasm'), secret);
await writeFile(join(dir, 'index.html'), `<!DOCTYPE html><html><head><title>Locked</title><link rel="icon" href="data:,"></head><body><script type="module">
  import { login } from "./runtime/lock.js";
  const sealed = new Uint8Array(await (await fetch("App.wasm.lock")).arrayBuffer());
  window.__opened = Array.from(await login(sealed, "Locked", (...who) => (window.__who = who)));
</script></body></html>`);
await lockSite(dir, 'App.wasm', logins);

await assert.rejects(access(join(dir, 'App.wasm')), 'the plain module is gone');
assert.match(await readFile(join(dir, 'index.html'), 'utf8'), /<meta name="fw-lock" content="App.wasm">/);
const sealed = new Uint8Array(await readFile(join(dir, 'App.wasm.lock')));
assert.deepEqual(await unlock(sealed, 'mutinta ', 'a long enough password'), secret, 'the name is not case sensitive');
assert.deepEqual(await unlock(sealed, 'bursar', ' another: with colons'), secret);
assert.equal(await unlock(sealed, 'bursar', 'a long enough password'), null, 'the password of another');
assert.equal(await unlock(sealed, 'nobody', 'a long enough password'), null);

const { server, base } = await serve(dir);
const { page, errors, browser } = await launch();
// crypto.subtle needs a secure context: localhost is one
await page.goto(base);
await page.getByLabel('Name').fill('mutinta');
await page.getByLabel('Password').fill('not the password');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.getByText('Name or password is wrong.').waitFor();
await page.getByLabel('Password').fill('a long enough password');
await page.getByLabel('Password').press('Enter');
await page.waitForFunction(() => window.__opened);
assert.deepEqual(await page.evaluate(() => window.__opened), Array.from(secret));
assert.equal(await page.locator('form').count(), 0, 'the form is gone');
assert.deepEqual(await page.evaluate(() => window.__who), ['mutinta', 'a long enough password'], 'told who opened it, the wrong try not among them');
assert.deepEqual(errors, []);

await browser.close();
server.close();
await rm(dir, { recursive: true, force: true });
console.log('ok - a locked build opens with a login and with nothing else');
