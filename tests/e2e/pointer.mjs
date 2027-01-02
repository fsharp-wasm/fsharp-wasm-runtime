// End-to-end: a press on a canvas that reaches below the window, without a compiled module.   node tests/e2e/pointer.mjs
// runtime/gfx.js focuses the canvas on the press.  A focus that scrolls it into view moves it under the pointer: the module is told another place than the one
// the person pressed, and the click is lost (fsharp-wasm-runtime#32).
import { fileURLToPath } from 'node:url';
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve(fileURLToPath(new URL('../..', import.meta.url)));
const { check, failures } = checker();
const { browser, page, errors } = await launch();
await page.setViewportSize({ width: 800, height: 600 });
await page.goto(`${base}/tests/e2e/keys.html`);

await page.evaluate(async () => {
  const { mount } = await import('/runtime/gfx.js');
  const noop = () => {};
  const canvas = document.getElementById('gfx');
  document.body.style.margin = '0';
  canvas.style.cssText = 'display:block;margin-top:200px;width:300px;height:600px';       // 200 px below the window
  window.heard = [];
  const onPointer = (kind, x, y) => { if (kind < 2) window.heard.push(`${kind ? 'up' : 'down'} ${Math.round(x)} ${Math.round(y)}`); };
  mount({ exports: { onResize: noop, onWheel: noop, onKey: noop, frame: noop, onPointer } }, canvas.id);
});

await page.mouse.click(100, 300);
const { heard, scrolled, focused } = await page.evaluate(() => ({ heard: window.heard, scrolled: window.scrollY, focused: document.activeElement?.id }));
check('a press does not scroll the page', scrolled === 0, `scrollY ${scrolled}`);
check('and the module is told the place that was pressed, on the press and on the release', heard.join(', ') === 'down 100 100, up 100 100', heard.join(', '));
check('and the canvas has the focus, so that a key comes to it', focused === 'gfx', String(focused));
check('no page errors', errors.length === 0, errors.join(' | '));

await browser.close();
server.close();
const failed = failures();
console.log(failed ? `\n${failed} check(s) failed` : '\nall pointer checks passed');
process.exit(failed ? 1 : 0);
