// End-to-end: the faces of runtime/gfx.js, carried in the weight (+1000 italic, +2000 monospace).   node tests/e2e/text.mjs
import { fileURLToPath } from 'node:url';
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve(fileURLToPath(new URL('../..', import.meta.url)));
const { check, failures } = checker();
const { browser, page, errors } = await launch();
await page.goto(`${base}/tests/e2e/keys.html`);

const seen = await page.evaluate(async () => {
  const { measure, fontOf, attach } = await import('/runtime/gfx.js');
  const canvas = document.createElement('canvas');
  canvas.id = 'faces';
  document.body.append(canvas);
  attach(canvas.id);
  const w = (s, code) => measure(s, 40, code);
  return {
    fonts: [fontOf(10, 400), fontOf(10, 700), fontOf(10, 1400), fontOf(10, 2400), fontOf(10, 3700)].map((f) => f.split(' ').slice(0, f.startsWith('italic') ? 3 : 2).join(' ')),
    mono: Math.abs(w('iiiiii', 2400) - w('WWWWWW', 2400)) < 0.5,
    proportional: w('iiiiii', 400) < w('WWWWWW', 400),
    bold: w('Wasm editor', 700) > w('Wasm editor', 400),
  };
});

check('the code is a CSS weight, italic and the family', JSON.stringify(seen.fonts) === JSON.stringify(['400 10px', '700 10px', 'italic 400 10px', '400 10px', 'italic 700 10px']), JSON.stringify(seen.fonts));
check('monospace has one width, the regular face has not', seen.mono && seen.proportional, JSON.stringify(seen));
check('bold is wider', seen.bold, JSON.stringify(seen));
check('no page errors', errors.length === 0, JSON.stringify(errors).slice(0, 300));

await browser.close();
server.close();
const failed = failures();
console.log(failed ? `\n${failed} check(s) failed` : '\nall text checks passed');
process.exit(failed ? 1 : 0);
