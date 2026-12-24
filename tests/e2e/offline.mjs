// End-to-end: an application built for offline use (tools/pwa.mjs, runtime/sw.js, runtime/offline.js) and the vault (runtime/vault.js).
//   node tests/e2e/offline.mjs
// The files of a build start without a network; a new build waits until it is asked for, then replaces the old one.  A text sealed under a
// passphrase comes back with it and only with it, and not after the key was forgotten.
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve, launch, checker } from './lib.mjs';
import { worker } from '../../tools/pwa.mjs';

const app = await mkdtemp(join(tmpdir(), 'offline-'));
for (const file of ['offline.js', 'vault.js']) await copyFile(new URL(`../../runtime/${file}`, import.meta.url), join(app, file));
const build = async (title) => {
  await writeFile(join(app, 'index.html'), `<!doctype html><meta charset="utf-8"><title>${title}</title><script type="module">
    import * as offline from './offline.js';
    window.states = []; window.network = [];
    offline.watch((s) => window.network.push(s));
    offline.install('sw.js', (s) => window.states.push(s));
    window.update = offline.update;
    window.vault = await import('./vault.js');
  </script>`);
  return worker(app);
};

const { server, base } = await serve(app);
const { check, failures } = checker();
const { browser, page, errors } = await launch();

const listed = await build('one');
check('the build lists its files, not the worker', listed.join() === './,index.html,offline.js,vault.js', listed.join());
await page.goto(`${base}/`);
await page.waitForFunction(() => window.states.includes('ready'));
await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
await page.context().setOffline(true);
await page.reload();
await page.waitForFunction(() => window.vault);
check('without a network the application starts', (await page.title()) === 'one');
check('and hears that there is none', (await page.evaluate(() => window.network)).includes('offline'), await page.evaluate(() => window.network.join()));
await page.context().setOffline(false);

await build('two');
await page.reload();
await page.waitForFunction(() => window.states.includes('update'));
check('a new build waits: the page is still the old one', (await page.title()) === 'one');
await Promise.all([page.waitForNavigation(), page.evaluate(() => window.update())]);
await page.waitForFunction(() => window.vault);
check('until it is asked for', (await page.title()) === 'two');
check('one cache is left', (await page.evaluate(async () => (await caches.keys()).length)) === 1);

const secret = 'Grüße: a note about a child, € and "quotes"';
const result = await page.evaluate(async (secret) => {
  const { open, seal, unseal, lock } = window.vault;
  const unsealing = (id, sealed) => new Promise((done) => unseal(id, sealed, (text) => done({ text }), (why) => done({ why })));
  const opened = (pass, sealed) => new Promise((done) => open(pass, sealed, (id, text) => done({ id, text }), (why) => done({ why })));
  const sealing = (id, text) => new Promise((done) => seal(id, text, (sealed) => done({ sealed }), (why) => done({ why })));
  const fresh = await opened('correct horse', '');
  const first = await sealing(fresh.id, secret);
  const second = await sealing(fresh.id, secret);
  const again = await opened('correct horse', first.sealed);
  const wrong = await opened('battery staple', first.sealed);
  const garbage = await opened('correct horse', 'not sealed');
  const own = await unsealing(fresh.id, second.sealed);
  lock(fresh.id);
  const other = await opened('correct horse', '');
  const foreign = await unsealing(other.id, second.sealed);
  return { fresh, first, second, again, wrong, garbage, locked: await sealing(fresh.id, secret), own, foreign };
}, secret);
check('a new vault is empty', result.fresh.text === '', JSON.stringify(result.fresh));
check('a sealed text says nothing of its content', result.first.sealed.startsWith('v1.') && !result.first.sealed.includes('child'), result.first.sealed);
check('and differs each time', result.first.sealed !== result.second.sealed);
check('the passphrase opens it', result.again.text === secret, JSON.stringify(result.again));
check('another does not', /wrong passphrase/.test(result.wrong.why ?? ''), JSON.stringify(result.wrong));
check('nor is any text a vault', /not a sealed text/.test(result.garbage.why ?? ''), JSON.stringify(result.garbage));
check('the open key unseals a further text of the vault', result.own.text === result.again.text, JSON.stringify(result.own));
check('but not one of another vault', /another vault/.test(result.foreign.why ?? ''), JSON.stringify(result.foreign));
check('a forgotten key seals nothing', /locked/.test(result.locked.why ?? ''), JSON.stringify(result.locked));
check('no page errors', errors.length === 0, JSON.stringify(errors).slice(0, 300));

await browser.close();
server.close();
await rm(app, { recursive: true, force: true });
const failed = failures();
console.log(failed ? `\n${failed} check(s) failed` : '\nall offline checks passed');
process.exit(failed ? 1 : 0);
