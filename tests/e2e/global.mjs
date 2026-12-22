// The loader's lookup of what a module names itself (runtime/global.js), on a made-up host: a function with its `this`, a property read and written, a name that does not exist (an error that says what is
// missing, when it is called, not when the module is linked), and that a name is made once.   node tests/e2e/global.mjs
import { globalImports } from '../../runtime/global.js';
import { checker } from './lib.mjs';

const { check, failures } = checker();
const host = {
    log: [],
    store: { data: new Map(), getItem(k) { return this.data.get(k) ?? null; }, setItem(k, v) { this.data.set(k, v); } },
    location: { href: 'https://example.org/a' },
    add: (a, b) => a + b,
};
const g = globalImports(host);

g['store.setItem']('k', 'v');
check('a function is called with the object it is a function of (`this`)', g['store.getItem']('k') === 'v' && host.store.data.get('k') === 'v');
check('a top-level function', g['add'](2, 3) === 5);
check('get: reads a property', g['get:location.href']() === 'https://example.org/a');
g['set:location.href']('https://example.org/b');
check('set: assigns it', host.location.href === 'https://example.org/b');
check('a name is made once', g['add'] === g['add']);
let said = '';
try { g['nothere.f'](); } catch (e) { said = e.message; }
check('a missing object is said when the function is called, and says what is missing', /nothere does not exist here/.test(said), said);
said = '';
try { g['store.nothing'](); } catch (e) { said = e.message; }
check('a missing function likewise', /store\.nothing is not a function here/.test(said), said);
check('asking for a name that is never called costs nothing and fails nothing', typeof g['localStorage.getItem'] === 'function');
const ctx = { calls: [], fillStyle: '', width: 7, fillRect(...a) { this.calls.push(a); return a.length; } };
check('.m calls a method of the object that is the first argument, with the rest', g['.fillRect'](ctx, 1, 2, 3, 4) === 4 && ctx.calls[0].join() === '1,2,3,4');
check('.get: and .set: read and write its property', g['.get:width'](ctx) === 7 && (g['.set:fillStyle'](ctx, 'red'), ctx.fillStyle === 'red'));
check('a name may carry a #suffix: the same function, another signature', g['.set:fillStyle#obj'](ctx, { gradient: 1 }) === undefined && typeof ctx.fillStyle === 'object' && g['.get:width#num'](ctx) === 7);
check('a receiver that is null does nothing (a canvas that was not found draws nothing)', g['.fillRect'](null, 1, 2, 3, 4) === undefined && g['.get:width'](undefined) === undefined);
host.Box = class { constructor(n) { this.n = n; } };
check('new: makes an object of the host', g['new:Box'](5).n === 5);
check('a symbol is not a name', g[Symbol.iterator] === undefined);
process.exit(failures() ? 1 : 0);
