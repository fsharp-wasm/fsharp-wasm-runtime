// End-to-end: runtime/audio.js without a compiled module.   node tests/e2e/audio.mjs
// A browser keeps a page silent until the person has done something on it: a tone asked before that is counted and dropped, and the first press makes the context and starts it.
import { fileURLToPath } from 'node:url';
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve(fileURLToPath(new URL('../..', import.meta.url)));
const { check, failures } = checker();
const { browser, page, errors } = await launch(['--autoplay-policy=document-user-activation-required']);
await page.goto(`${base}/tests/e2e/audio.html`);

const beep = { wave: 1, from: 440, to: 880, seconds: 0.05, gain: 0.05 };
const play = (n = 1) => page.evaluate(async ({ n, beep }) => {
  const a = await import('/runtime/audio.js');
  for (let i = 0; i < n; i++) a.tone(beep.wave, beep.from, beep.to, beep.seconds, beep.gain);
  return a.stats();
}, { n, beep });
const settle = (ms) => page.waitForTimeout(ms);

const before = await play();
check('a tone before the first press is counted and not sounded', before.asked === 1 && before.sounded === 0 && before.running === 0, JSON.stringify(before));

await page.click('#b');
await page.waitForFunction(async () => (await import('/runtime/audio.js')).stats().running === 1, null, { timeout: 5000 });
const after = await play();
check('after a press the context runs and the next tone sounds', after.running === 1 && after.sounded === 1 && after.asked === 2, JSON.stringify(after));

await settle(150);
const done = (await page.evaluate(async () => (await import('/runtime/audio.js')).stats()));
check('a tone that has ended is no longer a voice', done.active === 0, JSON.stringify(done));

const flurry = await play(40);
check('at most sixteen tones sound at once, the others are dropped', flurry.active <= 16 && flurry.sounded - after.sounded === 16 && flurry.asked - after.asked === 40, JSON.stringify(flurry));

await settle(150);
await page.evaluate(async () => (await import('/runtime/audio.js')).mute(true));
const quiet = await play(3);
check('muted: asked, not sounded', quiet.muted === 1 && quiet.sounded === flurry.sounded && quiet.asked === flurry.asked + 3, JSON.stringify(quiet));
await page.evaluate(async () => (await import('/runtime/audio.js')).mute(false));
const loud = await play();
check('and sound again after', loud.sounded === quiet.sounded + 1, JSON.stringify(loud));

check('no error reached the page', errors.length === 0, errors.join('; '));
await browser.close();
server.close();
process.exit(failures() ? 1 : 0);
