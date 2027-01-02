// The format of FSharp.Wasm.Secrets in a page (runtime/vault.js, sealNamed and openNamed), in Chromium: what .NET sealed opens, a value comes back
// under its name and key alone, and a locked vault gives nothing.
//   node tests/e2e/secrets.mjs
import { fileURLToPath } from 'node:url';
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve(fileURLToPath(new URL('../../runtime', import.meta.url)));
const { page, errors, browser } = await launch();
const { check, failures } = checker();
// crypto.subtle needs a secure context: localhost is one; any file of the folder gives the page its origin
await page.goto(`${base}/vault.js`);

const got = await page.evaluate(async () => {
  const vault = await import('/vault.js');
  const ask = (f, ...args) => new Promise((resolve) => f(...args, (value) => resolve(value), (why) => resolve(`refused ${why}`)));
  const adopted = (bytes) => ask(vault.adopt, btoa(String.fromCharCode(...bytes)));
  const passphrase = (words) => new Promise((resolve, reject) => vault.open(words, '', (id) => resolve(id), reject));
  const shared = await adopted(Array.from({ length: 32 }, (_, i) => i)), other = await adopted(new Array(32).fill(7));
  const mine = await passphrase('a long enough passphrase'), theirs = await passphrase('a long enough passphrase');
  const name = 'tenant/flow/stripe';
  const fromDotNet = await ask(vault.openNamed, shared, name, 's1.k1.KeigJhSxUvFD1Q3C.wXrk_2-9VfNB2JeDdclsU6y85PTiRJ71gOCxhzp_QZ5w2wg');
  const a = await ask(vault.sealNamed, mine, name, 'Grüße €'), b = await ask(vault.sealNamed, mine, name, 'Grüße €');
  const results = {
    fromDotNet, a, b,
    back: await ask(vault.openNamed, mine, name, a),
    moved: await ask(vault.openNamed, mine, 'other/flow/stripe', a),
    changed: await ask(vault.openNamed, mine, name, a.slice(0, -2)),
    wrongKey: await ask(vault.openNamed, other, name, await ask(vault.sealNamed, shared, name, 'v')),
    anotherVault: await ask(vault.openNamed, theirs, name, a),
    adopted: await ask(vault.sealNamed, shared, name, 'v'),
    notText: await ask(vault.sealNamed, mine, name, '\ud800'),
  };
  vault.lock(mine);
  results.lockedOpen = await ask(vault.openNamed, mine, name, a);
  results.lockedSeal = await ask(vault.sealNamed, mine, name, 'v');
  return results;
});

check('what the .NET cipher sealed opens here', got.fromDotNet === 'sk_live_Grüße €', got.fromDotNet);
check('a value comes back, and two seals of it differ', got.back === 'Grüße €' && got.a !== got.b, `${got.back} ${got.a}`);
check('the key id is the salt of the vault, or "adopted"', /^s1\.[\w-]{22}\.[\w-]{16}\.[\w-]+$/.test(got.a) && got.adopted.startsWith('s1.adopted.'), `${got.a} ${got.adopted}`);
for (const [what, value, why] of [
  ['under another name', got.moved, 'the secret does not open'], ['cut', got.changed, 'the secret does not open'],
  ['under another key', got.wrongKey, 'the secret does not open'], ['of another vault of the same passphrase', got.anotherVault, 'sealed by another vault'],
  ['after the vault was locked', got.lockedOpen, 'the vault is locked'], ['sealing after the lock', got.lockedSeal, 'the vault is locked'],
  ['sealing what is no text', got.notText, 'the secret is not text'],
]) check(`refused: ${what}`, value === `refused ${why}`, value);
check('no error in the page', errors.length === 0, errors.join());

await browser.close();
server.close();
process.exit(failures() ? 1 : 0);
