// End-to-end: runtime/files.js hands a text to the person as a file.   node tests/e2e/files.mjs
// What a module's Browser.Files.download does: the file has the name that was given and the text that was given, as UTF-8; no page error follows.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve(fileURLToPath(new URL('../..', import.meta.url)));
const { check, failures } = checker();
const { browser, page, errors } = await launch();
await page.goto(`${base}/tests/e2e/keys.html`);        // a page with nothing on it

const save = async (fileName, mimeType, text) => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.evaluate(async ([f, m, t]) => (await import('/runtime/files.js')).download(f, m, t), [fileName, mimeType, text]),
  ]);
  return { name: download.suggestedFilename(), text: readFileSync(await download.path(), 'utf8') };
};

const html = '<!doctype html>\n<p>Grüße, € — "quoted" & <b>bold</b></p>\n';
const a = await save('newsletter-email.html', 'text/html', html);
check('the file has the name that was given', a.name === 'newsletter-email.html', a.name);
check('and the text that was given, with non-ASCII characters as UTF-8', a.text === html, JSON.stringify(a.text));
const b = await save('notes.txt', '', 'two\nlines');
check('an empty mime type is text/plain: the file is saved all the same', b.name === 'notes.txt' && b.text === 'two\nlines', JSON.stringify(b));
const c = await save('empty.json', 'application/json', '');
check('an empty text is an empty file', c.name === 'empty.json' && c.text === '', JSON.stringify(c));
// pick: the dialog opens on a click, the chosen file is read as UTF-8, a cancelled dialog calls nothing.
// One listener for the whole run: Playwright intercepts the dialog only while somebody listens, and a listener added by each `waitForEvent` is switched on asynchronously, so a click right behind it can open the real dialog.
let chooserWanted = () => {};
page.on('filechooser', (c) => chooserWanted(c));
const pick = async (accept, file, how = 'pick') => {
  // the module is loaded before the click: the dialog must open in the click itself, while the page's transient activation is there, not after a load that the click started
  await page.evaluate(async ([a, h]) => { const m = await import('/runtime/files.js'); window.__picked = []; document.addEventListener('click', () => m[h](a, (name, text) => window.__picked.push({ name, text })), { once: true }); }, [accept, how]);
  const opened = new Promise((resolve) => { chooserWanted = resolve; });
  await page.mouse.click(5, 5);
  const chooser = await opened;
  const offered = await chooser.element().evaluate((i) => i.accept);
  if (file) await chooser.setFiles(file);
  await page.waitForTimeout(200);
  return { offered, picked: await page.evaluate(() => window.__picked) };
};
const doc = '{"title":"Grüße €","nodes":[]}';
const d = await pick('.json,application/json', { name: 'sign-in.json', mimeType: 'application/json', buffer: Buffer.from(doc, 'utf8') });
check('pick: the dialog is asked for what was given', d.offered === '.json,application/json', d.offered);
check('pick: the chosen file comes back with its name and its text as UTF-8', d.picked.length === 1 && d.picked[0].name === 'sign-in.json' && d.picked[0].text === doc, JSON.stringify(d.picked));
const e = await pick('', { name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) });
check('pick: an empty file is an empty text', e.picked.length === 1 && e.picked[0].text === '', JSON.stringify(e.picked));
const f = await pick('', null);
check('pick: a dialog that is left without a file calls nothing', f.picked.length === 0, JSON.stringify(f.picked));
// every byte there is, over more than one of the pieces it is read in
const all = Buffer.from(Array.from({ length: 70000 }, (_, i) => i % 256));
const g = await pick('.docx', { name: 'a.docx', mimeType: 'application/octet-stream', buffer: all }, 'pickBytes');
check('pickBytes: every byte comes back as the character of its code', g.picked.length === 1 && g.picked[0].text.length === all.length && [...g.picked[0].text].every((ch, i) => ch.charCodeAt(0) === all[i]), `${g.picked[0]?.text.length}`);
// pickWithin: a picture that is too large is drawn smaller until its JPEG fits; what fits, and what is no picture, comes as it is
const within = async (accept, most, file) => {
  await page.evaluate(async ([a, n]) => { const m = await import('/runtime/files.js'); window.__picked = []; document.addEventListener('click', () => m.pickWithin(a, n, (name, bytes) => window.__picked.push({ name, bytes })), { once: true }); }, [accept, most]);
  const opened = new Promise((resolve) => { chooserWanted = resolve; });
  await page.mouse.click(5, 5);
  await (await opened).setFiles(file);
  await page.waitForFunction(() => window.__picked.length > 0);
  return page.evaluate(() => window.__picked[0]);
};
// noise does not compress: a PNG of some megabytes
const noise = await page.evaluate(async () => {
  const canvas = new OffscreenCanvas(1600, 1200), context = canvas.getContext('2d'), image = context.createImageData(1600, 1200);
  for (let i = 0; i < image.data.length; i += 65536) crypto.getRandomValues(image.data.subarray(i, i + 65536));
  context.putImageData(image, 0, 0);
  return Array.from(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()), (b) => String.fromCharCode(b)).join('');
});
const png = { name: 'birth certificate.png', mimeType: 'image/png', buffer: Buffer.from(noise, 'latin1') };
const h = await within('image/*', 400000, png);
check(`pickWithin: a picture of ${png.buffer.length} bytes is made to fit (${h.bytes.length}), a JPEG and named so`, h.name === 'birth certificate.jpg' && h.bytes.length <= 400000 && h.bytes.charCodeAt(0) === 0xff && h.bytes.charCodeAt(1) === 0xd8, h.name);
const i = await within('', 1000000, { name: 'small.txt', mimeType: 'text/plain', buffer: Buffer.from('as it is') });
check('pickWithin: what fits comes as it is', i.name === 'small.txt' && i.bytes === 'as it is', JSON.stringify(i));
const j = await within('', 1000, { name: 'broken.png', mimeType: 'image/png', buffer: all });
check('pickWithin: what cannot be drawn comes as it is, however large', j.name === 'broken.png' && j.bytes.length === all.length, `${j.bytes.length}`);
check('no page errors', errors.length === 0, JSON.stringify(errors).slice(0, 300));

await browser.close();
server.close();
const failed = failures();
console.log(failed ? `\n${failed} check(s) failed` : '\nall file checks passed');
process.exit(failed ? 1 : 0);
