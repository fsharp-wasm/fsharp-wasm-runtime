// End-to-end: the storage glue answers every operation, a failure included (runtime/storage.js and the Try functions of runtime/indexeddb.js).  A module cannot catch an exception of the host,
// so a refused storage, a spent quota and a database that cannot be opened must come back as a value; these are tested against the real browser, with the failures made on purpose.
//   node tests/e2e/storage.mjs
import { fileURLToPath } from 'node:url';
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve(fileURLToPath(new URL('../..', import.meta.url)));
const { check, failures } = checker();
const { browser, page, errors } = await launch();

try {
  await page.goto(`${base}/index.html`);

  // ── localStorage: found / missing / failed are three different answers, an empty text is a text
  const get = (key) => page.evaluate(async (k) => {
    const g = await import('/runtime/storage.js');
    return new Promise((resolve) => g.tryGet(k, (v) => resolve(['found', v]), () => resolve(['missing']), (e) => resolve(['failed', e])));
  }, key);
  const set = (key, value) => page.evaluate(async ([k, v]) => {
    const g = await import('/runtime/storage.js');
    return new Promise((resolve) => g.trySet(k, v, () => resolve(['ok']), (e) => resolve(['failed', e])));
  }, [key, value]);
  check('localStorage: a key that was never set is missing', JSON.stringify(await get('never')) === '["missing"]');
  check('a text is set, and found as it was (control characters, a surrogate pair)', JSON.stringify(await set('k', 'a\u0000b\n😀')) === '["ok"]' && JSON.stringify(await get('k')) === '["found","a\\u0000b\\n😀"]');
  check('an empty text is a text, not a missing key', JSON.stringify(await set('empty', '')) === '["ok"]' && JSON.stringify(await get('empty')) === '["found",""]');
  const keys = await page.evaluate(async () => { const g = await import('/runtime/storage.js'); return new Promise((resolve) => g.tryKeys((ks) => resolve(ks), (e) => resolve(['failed', e]))); });
  check('the keys are listed', ['empty', 'k'].every((k) => keys.includes(k)), JSON.stringify(keys));
  // the quota, and a storage that is refused: the host throws, the glue says so
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); }; });
  const full = await set('x', 'y');
  check('a spent quota comes back as a failure with the browser\'s words', full[0] === 'failed' && /quota/i.test(full[1]), JSON.stringify(full));
  await page.evaluate(() => { Storage.prototype.getItem = () => { throw new DOMException('Access is denied', 'SecurityError'); }; });
  const denied = await get('k');
  check('a refused storage comes back as a failure too', denied[0] === 'failed' && /denied/i.test(denied[1]), JSON.stringify(denied));

  // ── IndexedDB
  await page.goto(`${base}/index.html`);
  const db = 'storage-e2e-' + Date.now();
  const idb = (fn, ...args) => page.evaluate(async ([f, name, a]) => {
    const g = await import('/runtime/indexeddb.js');
    window.__dbs ??= {};
    const open = () => new Promise((resolve) => g.tryOpen(name, 1, (d) => { window.__dbs[name] = d; resolve(['ok']); }, (e) => resolve(['failed', e])));
    if (f === 'open') return open();
    const d = window.__dbs[name];
    const run = {
      put: () => new Promise((resolve) => g.tryPut(d, a[0], a[1], () => resolve(['ok']), (e) => resolve(['failed', e]))),
      get: () => new Promise((resolve) => g.tryGet(d, a[0], (v) => resolve(['found', v]), () => resolve(['missing']), (e) => resolve(['failed', e]))),
      delete: () => new Promise((resolve) => g.tryDelete(d, a[0], () => resolve(['ok']), (e) => resolve(['failed', e]))),
      keys: () => new Promise((resolve) => g.tryKeys(d, (ks) => resolve(['ok', ks]), (e) => resolve(['failed', e]))),
    };
    return run[f]();
  }, [fn, db, args]);
  check('IndexedDB: the database is opened', JSON.stringify(await idb('open')) === '["ok"]');
  check('a key that was never put is missing', JSON.stringify(await idb('get', 'nope')) === '["missing"]');
  check('a put answers when its transaction has completed, and the text is found as it was', JSON.stringify(await idb('put', 'doc/1', '{"a":"ü€😀"}')) === '["ok"]' && JSON.stringify(await idb('get', 'doc/1')) === '["found","{\\"a\\":\\"ü€😀\\"}"]');
  check('an empty text is a text', JSON.stringify(await idb('put', 'doc/2', '')) === '["ok"]' && JSON.stringify(await idb('get', 'doc/2')) === '["found",""]');
  check('the keys are listed', JSON.stringify(await idb('keys')) === '["ok",["doc/1","doc/2"]]');
  check('a delete removes it, and a second one is no failure', JSON.stringify(await idb('delete', 'doc/1')) === '["ok"]' && JSON.stringify(await idb('delete', 'doc/1')) === '["ok"]' && JSON.stringify(await idb('get', 'doc/1')) === '["missing"]');
  // a value that cannot be cloned is not ours (text only), but a transaction that aborts must come back: a closed database throws in `transaction`
  await page.evaluate(() => window.__dbs[Object.keys(window.__dbs)[0]].close());
  const closed = await idb('put', 'x', 'y');
  check('a database that was closed answers a failure, not silence', closed[0] === 'failed', JSON.stringify(closed));
  // no IndexedDB at all (a browser that has none)
  await page.evaluate(() => { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); });
  const none = await idb('open');
  check('a browser without IndexedDB answers a failure when the database is opened', none[0] === 'failed', JSON.stringify(none));
  check('no errors in the page console', errors.length === 0, errors.join(' | '));
} finally { await browser.close(); server.close(); }
const failed = failures();
console.log(failed ? `\n${failed} check(s) failed` : '');
process.exit(failed ? 1 : 0);
