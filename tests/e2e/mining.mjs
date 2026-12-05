// End-to-end: the mining control room (fsharp-wasm-scada, demos/Mining) in a real Chromium.
//   E2E_ROOT=site node tests/e2e/mining.mjs       (or after `node build/build.js --demo mining`: dist/)
// What is judged: that the page boots and paints, that the nine pages of the menu are reached by key and by click and each is another picture, that the plant goes on with the
// clock, and that the alarm flow works through the real page: a fault injected on the simulator page becomes an active alarm that waits for a person, and acknowledging it takes it out
// of the waiting.  A canvas has no DOM to read, so the module exports what the page shows as numbers (`pageIndex`, `alarmsActive`, ...).
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve();
const { check, failures } = checker();
const { browser, page, errors } = await launch();
await page.setViewportSize({ width: 1400, height: 1000 });             // the canvas is 82vh high: 820 CSS pixels, and the layout below is the one of that size
await page.goto(`${base}/demos/mining/`);
await page.waitForFunction(() => window.__instance, null, { timeout: 90000 });

const canvas = page.locator('#gfx');
const read = () => page.evaluate(() => {
  const e = window.__instance.exports;
  return { page: e.pageIndex(), count: e.pageCount(), time: e.plantTime(), active: e.alarmsActive(), waiting: e.alarmsWaiting(), version: e.version() };
});
/** Pixels of the canvas: a hash and the number of distinct colours (a sample of the pixels, as a picture of what is shown). */
const look = () => page.evaluate(() => {
  const c = document.getElementById('gfx');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 0; const colours = new Set();
  for (let i = 0; i < d.length; i += 4) {
    h = (Math.imul(h, 31) + d[i] + (d[i + 1] << 8) + (d[i + 2] << 16)) | 0;
    if (i % 52 === 0) colours.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
  }
  return { hash: h, colours: colours.size };
});
const settle = (ms = 700) => page.waitForTimeout(ms);
/** Click at a point of the canvas, given in CSS pixels from its top left corner. */
const click = async (x, y) => { const b = await canvas.boundingBox(); await page.mouse.click(b.x + x, b.y + y); };
const until = (what, f, timeout = 30000) => page.waitForFunction(f, null, { timeout }).then(() => true, () => false);

// ── boot ───────────────────────────────────────────────────────────────────
await canvas.scrollIntoViewIfNeeded();
await settle(1200);
const start = await read();
check('the module announces nine pages and opens on the overview', start.count === 9 && start.page === 0, JSON.stringify(start));
check('the plant has run for a while when the page opens (the screen shows a concentrator at work)', start.time >= 1800, `${start.time}`);
const first = await look();
check('the overview paints (many colours, not a blank canvas)', first.colours > 40, `${first.colours} colours`);
check('no alarm waits at the start', start.active === 0 && start.waiting === 0, JSON.stringify(start));

// ── the nine pages by key: each is its own page and its own picture ─────────────────────────────
await canvas.focus();
const seen = new Map([[first.hash, 0]]);
let keysOk = true, picturesOk = true;
for (let i = 2; i <= 9; i++) {
  await page.keyboard.press(String(i));
  await settle();
  const s = await read(), l = await look();
  if (s.page !== i - 1) { keysOk = false; console.log(`  key ${i}: page ${s.page}`); }
  if (l.colours < 25) { picturesOk = false; console.log(`  page ${i - 1}: ${l.colours} colours`); }
  if (seen.has(l.hash)) { picturesOk = false; console.log(`  page ${i - 1} looks as page ${seen.get(l.hash)}`); }
  seen.set(l.hash, i - 1);
}
check('keys 2 to 9 open the pages 1 to 8 of the menu', keysOk);
check('every page paints and no two pages look alike', picturesOk);
await page.keyboard.press('1');
await settle();
check('key 1 is back at the overview', (await read()).page === 0, JSON.stringify(await read()));

// ── a click on the menu: Milling is the third entry ────────────────────────────────────────────
const before = await read();
await click(78, 214);
await settle();
const afterClick = await read();
check('a click on the menu opens the page of the entry (Milling)', afterClick.page === 2 && afterClick.version > before.version, JSON.stringify(afterClick));

// ── the plant goes on with the clock ───────────────────────────────────────────────────────────
const t0 = (await read()).time;
await page.waitForTimeout(2000);
const t1 = (await read()).time;
check('the plant goes on with the clock (20 times real time on the page: two seconds are about forty)', t1 - t0 > 20 && t1 - t0 < 200, `${t0} → ${t1}`);

// ── the alarm flow through the page: simulator → fault → alarm → acknowledged ───────────────
await page.keyboard.press('9');                                          // the simulator
await settle();
await click(732, 185);                                                   // "Inject fault" of the first fault: the crusher jam
await settle(400);
const alarmed = await until('an alarm', () => window.__instance.exports.alarmsActive() > 0, 60000);
const afterFault = await read();
check('a fault injected on the simulator page becomes an active alarm that waits for a person', alarmed && afterFault.waiting > 0, JSON.stringify(afterFault));
const banner = await look();
await page.keyboard.press('1');
await settle();
await click(769, 547);                                                   // "Acknowledge all" on the overview
await settle(600);
const acked = await read();
check('"Acknowledge all" takes the alarms out of the waiting, and they stay active while the fault is there', acked.waiting === 0 && acked.active > 0, JSON.stringify(acked));
check('the banner at the top changed with the alarm', banner.hash !== (await look()).hash);

check('no page errors', errors.length === 0, JSON.stringify(errors).slice(0, 400));
await browser.close();
server.close();
if (failures() > 0) { console.log(`\n${failures()} failed`); process.exit(1); }
