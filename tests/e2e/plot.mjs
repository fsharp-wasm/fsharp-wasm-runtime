// End-to-end: the Plot demo (fsharp-wasm-graphics, FSharp.Graphics.Plot on the data graph) in a real Chromium.
//   E2E_ROOT=site node tests/e2e/plot.mjs       (or after `node build/build.js`: dist/)
// What is judged: that every kind of chart and figure draws, that the pointer lights the mark under it (a hover costs a frame, though nothing moves), that a click on the legend switches a series off and
// on again, that a variant is another chart of the same data, that new data makes the chart slide and that an undo brings back exactly the picture that was there (the data graph's inverse patch),
// that a stream of samples keeps arriving as edits, and that a chart at rest draws nothing at all.  "The same picture" after a switch or an undo is judged with `drift`, not by a hash: see there.
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve();
const { check, failures } = checker();
const { browser, page, errors } = await launch();
await page.setViewportSize({ width: 1280, height: 1400 });
// every call that puts ink on the 2D canvas is counted: a frame of the chart is thousands of them, a chart at rest is none
await page.addInitScript(() => {
  window.__ink = 0;
  for (const m of ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'drawImage']) {
    const o = CanvasRenderingContext2D.prototype[m];
    CanvasRenderingContext2D.prototype[m] = function (...a) { window.__ink++; return o.apply(this, a); };
  }
});
await page.goto(`${base}/demos/plot/`);
await page.waitForFunction(() => /Loaded/.test(document.getElementById('status')?.textContent ?? ''), null, { timeout: 90000 });

const canvas = page.locator('#gfx');
const tabs = page.locator('#tabs button');
const box = () => canvas.boundingBox();
const settle = (ms = 1800) => page.waitForTimeout(ms);                 // longer than any transition of the demo
const ink = () => page.evaluate(() => window.__ink);
/** Pixels of the canvas: a hash, the number of colours, and how many pixels are near a colour. */
const look = (near) => page.evaluate((near) => {
  const c = document.getElementById('gfx');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 0, hits = 0; const colours = new Set();
  for (let i = 0; i < d.length; i += 4) {
    h = (Math.imul(h, 31) + d[i] + (d[i + 1] << 8) + (d[i + 2] << 16)) | 0;
    if (i % 52 === 0) colours.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    if (near && Math.abs(d[i] - near[0]) < 14 && Math.abs(d[i + 1] - near[1]) < 14 && Math.abs(d[i + 2] - near[2]) < 14) hits++;
  }
  return { hash: h, colours: colours.size, hits };
}, near);
/** Keep the pixels of the canvas under a name. */
const keep = (name) => page.evaluate((name) => { const c = document.getElementById('gfx'); (window.__kept ??= {})[name] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }, name);
/**
 * How far two kept pictures are apart.  A frame that redraws only what changed clips every region, and this browser rasterises an antialiased polygon that crosses the edge of a clip
 * differently from one that does not (measured 2026-12-05, headless Chromium, in a page of twenty lines without any of our code: a thin ribbon, 40 to 167 pixels, up to 41 of 255 in a
 * channel), so the picture after an undo is the same one as before to within the edge pixels of the lines, not to the last bit.  `big` counts the pixels that are really another colour
 * (a channel by more than a quarter), `some` all that differ at all.
 */
const drift = (a, b) => page.evaluate(([a, b]) => {
  const x = window.__kept[a], y = window.__kept[b]; let big = 0, some = 0;
  for (let i = 0; i < x.length; i += 4) {
    const d0 = Math.abs(x[i] - y[i]), d1 = Math.abs(x[i + 1] - y[i + 1]), d2 = Math.abs(x[i + 2] - y[i + 2]);
    if (d0 + d1 + d2 > 6) some++;
    if (Math.max(d0, d1, d2) > 64) big++;
  }
  return { big, some, total: x.length / 4 };
}, [a, b]);
const alike = (d) => d.big === 0 && d.some <= d.total * 0.002;
const BLUE = [0x3b, 0x82, 0xf6], GREEN = [0x22, 0xc5, 0x5e], AMBER = [0xf5, 0x9e, 0x0b];
const goTo = async (i, name) => {
  await tabs.nth(i).click();
  await page.waitForFunction((name) => document.querySelector('#tabs button[aria-selected="true"]')?.textContent === name, name, { timeout: 30000 });
  await page.mouse.move(0, 0);                                         // the pointer is out of the chart
  await settle();
};
const text = (id) => page.textContent(`#${id}`);

// ── the tabs ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const names = ['Revenue', 'Visitors', 'Two axes', 'Campaigns', 'Channels', 'Radar', 'Utilisation', 'Cash flow', 'A stream', 'Network', 'Linked', 'Flows', 'Hierarchy', 'Distribution', 'Map'];
check('the module announces the nine charts and the six figures', (await tabs.count()) === names.length && (await tabs.allTextContents()).join('|') === names.join('|'), (await tabs.allTextContents()).join('|'));
check('the first is selected and says what it covers', (await tabs.first().getAttribute('aria-selected')) === 'true' && (await text('covers')).length > 40, await text('covers'));

// ── the chart fits the canvas on load, and follows it when the window changes ───────────────────────────────────────────────────────────────────────────────────────
await page.mouse.move(0, 0);
await settle(2200);
const atLoad = await look();
await goTo(0, 'Revenue');                                              // selecting a chart fits it to the canvas, so this is the picture of a chart that fits
check('on load the chart already fits the canvas', (await look()).hash === atLoad.hash, `${atLoad.hash} against ${(await look()).hash}`);
await page.setViewportSize({ width: 900, height: 1400 });
await settle(1600);
const narrow = await look();
await goTo(0, 'Revenue');
check('a narrower window makes the chart narrower at once, as selecting it again would', narrow.hash !== atLoad.hash && narrow.hash === (await look()).hash, `${atLoad.hash} ${narrow.hash} ${(await look()).hash}`);
await page.setViewportSize({ width: 1280, height: 1400 });
await settle(1600);
check('and a wider one makes it as wide as it was', (await look()).hash === atLoad.hash);

// ── every kind draws ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const drawn = [];
for (const [i, name] of names.entries()) {
  await goTo(i, name);
  const v = await look();
  drawn.push([name, v.colours]);
  check(`${name}: drawn in many colours (gradients, text, a legend)`, v.colours > 14, JSON.stringify(v));
}
console.log(`  (colours: ${drawn.map(([n, c]) => `${n} ${c}`).join(', ')})`);

// ── the pointer lights the mark under it ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
await goTo(0, 'Revenue');
let b = await box();
const rest = await look(BLUE);
await keep('rest');
await page.mouse.move(b.x + 46 + 0.078 * (b.width - 72), b.y + 0.73 * b.height);        // the first bar, a third of the way up
await page.waitForTimeout(300);
const hovered = await look(BLUE);
check('the pointer over a bar draws its card and dims the others', hovered.hash !== rest.hash, JSON.stringify([rest.hits, hovered.hits]));
await page.mouse.move(0, 0);
await page.waitForTimeout(300);
await keep('left');
const leftDrift = await drift('rest', 'left');
check('and the picture comes back when the pointer leaves', alike(leftDrift), JSON.stringify(leftDrift));

// ── the legend switches a series off and on again ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const legend = { x: b.x + b.width / 2 - 76, y: b.y + b.height - 27 };                      // the first item of the legend, centred under the plot
await page.mouse.click(legend.x, legend.y);
await settle(1200);
await page.mouse.move(0, 0);
const off = await look(BLUE);
check('a click on the legend item "2025" takes its bars away', off.hits < rest.hits * 0.25, `${rest.hits} -> ${off.hits}`);
await page.mouse.click(legend.x, legend.y);
await settle(1200);
await page.mouse.move(0, 0);
await keep('on');
const onDrift = await drift('rest', 'on');
check('and a second click brings them back, the same picture as before', alike(onDrift), JSON.stringify(onDrift));

// ── a variant is another chart of the same data ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
await goTo(1, 'Visitors');
const variantCount = await page.locator('#variants button').count();
check('a chart with variants offers them as buttons, the first one pressed', variantCount >= 3 && (await page.locator('#variants button').first().getAttribute('aria-pressed')) === 'true', String(variantCount));
const asLines = await look();
await keep('lines');
await page.locator('#variants button').nth(1).click();
await settle();
await page.mouse.move(0, 0);
const asOther = await look();
check('another variant draws another chart of the same data', asOther.hash !== asLines.hash && (await page.locator('#variants button').nth(1).getAttribute('aria-pressed')) === 'true', `${asLines.hash} -> ${asOther.hash}`);
await page.locator('#variants button').first().click();
await settle();
await page.mouse.move(0, 0);
await keep('lines again');
const linesDrift = await drift('lines', 'lines again');
check('and back to the first one the picture of the first one', alike(linesDrift), JSON.stringify(linesDrift));

// ── new data slides, an undo brings back exactly what was there ────────────────────────────────────────────────────────────────────────────────────────────────────
await goTo(0, 'Revenue');
const before = await look();
await keep('before');
check('nothing to undo yet', await page.locator('#undo').isDisabled());
await page.click('#mutate');
await page.waitForTimeout(250);
const midway = await look();
await settle();
await page.mouse.move(0, 0);
const after = await look();
check('new data is an edit of the document, and says what it cost the data graph', /\w/.test(await text('edit')) && (await text('edit')) !== '–', await text('edit'));
check('the chart moved to it, and was seen in between (a transition, not a jump)', after.hash !== before.hash && midway.hash !== after.hash && midway.hash !== before.hash, `${before.hash} ${midway.hash} ${after.hash}`);
check('and the edit can be undone', !(await page.locator('#undo').isDisabled()));
console.log(`  (new data: ${await text('edit')})`);
console.log(`  (drift of the pictures that came back, pixels that differ / far apart of ${onDrift.total}: legend ${onDrift.some}/${onDrift.big}, variant ${linesDrift.some}/${linesDrift.big}, pointer ${leftDrift.some}/${leftDrift.big})`);
await page.click('#undo');
await settle();
await page.mouse.move(0, 0);
await keep('undone');
const undoneDrift = await drift('before', 'undone');
check('the undo brings back the picture that was there (the inverse patch of the data graph)', alike(undoneDrift), JSON.stringify(undoneDrift));
check('and there is nothing left to undo', await page.locator('#undo').isDisabled());
console.log(`  (and the undo: ${undoneDrift.some} pixels differ, ${undoneDrift.big} far apart)`);

// ── the keys ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
await canvas.focus();
await page.keyboard.press('ArrowRight');
await page.waitForFunction(() => document.querySelector('#tabs button[aria-selected="true"]')?.textContent === 'Visitors', null, { timeout: 10000 });
check('→ shows the next chart', true);
await page.keyboard.press('ArrowLeft');
await page.waitForFunction(() => document.querySelector('#tabs button[aria-selected="true"]')?.textContent === 'Revenue', null, { timeout: 10000 });
check('← the one before', true);

// ── a chart at rest draws nothing; one that moves draws ────────────────────────────────────────────────────────────────────────────────────────────────────────
await page.mouse.move(0, 0);
await settle();
const idle0 = await ink();
await page.waitForTimeout(1000);
const idle1 = await ink();
check('a chart that has arrived draws nothing at all while it rests', idle1 === idle0, `${idle0} -> ${idle1} calls on the canvas`);
await page.click('#mutate');
await page.waitForTimeout(300);
check('and one that moves draws', (await ink()) > idle1 + 200, `${idle1} -> ${await ink()}`);
await settle();
await page.click('#undo');
await settle();

// ── a stream of samples ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
await goTo(8, 'A stream');
await page.evaluate(() => { window.__edits = 0; document.getElementById('gfx').addEventListener('gfx', (e) => { if (e.detail.kind === 'edit') window.__edits++; }); });
const s0 = await ink();
await page.waitForTimeout(4500);
const edits = await page.evaluate(() => window.__edits);
check('a sample arrives every 0.8 seconds as an edit of the document (each one is announced with what it cost) and the chart moves for it', edits >= 4 && edits <= 7 && (await ink()) > s0 + 2000, `${edits} edits in 4.5 s, ${await ink() - s0} calls on the canvas`);
check('an edit of a stream runs the spec and the scene, not a thing more', /^sample: \d+ of \d+ calcs ran, \d+ changed$/.test(await page.evaluate(() => document.getElementById('edit').textContent)), await text('edit'));
check('the page shows how long a frame takes', Number(await text('frame-ms')) > 0, await text('frame-ms'));
console.log(`  (a frame takes ${await text('frame-ms')} ms, 95th percentile ${await text('frame-p95')} ms)`);

check('no page errors', errors.filter((e) => !/WebGPU|ERR_/.test(e)).length === 0, JSON.stringify(errors).slice(0, 400));
await browser.close();
server.close();
if (failures() > 0) { console.log(`\n${failures()} failed`); process.exit(1); }
