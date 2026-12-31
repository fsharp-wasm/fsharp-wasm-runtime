// End-to-end: every demo, compiled from F# to WasmGC, runs in a real Chromium and does what its source says.
//   node build/build.js && node tests/e2e/demos.mjs [demo …]      (E2E_ROOT=site: test the committed site instead of dist/)
import { serve, launch, checker, GPU_FLAGS } from './lib.mjs';

const { server, base } = await serve();
const { check, failures } = checker();
const only = process.argv.slice(2);

/** One demo = one page: run `body(page, t)` against it and assert that nothing threw. `args` are flags for Chromium (GPU_FLAGS: a WebGPU adapter without a GPU). */
const demo = async (name, body, args = []) => {
  if (only.length && !only.includes(name)) return;
  console.log(`\n── ${name}`);
  const { browser, page, errors } = await launch(args);
  try {
    await page.goto(`${base}/demos/${name}/`);
    await page.waitForFunction(() => /Loaded|loaded/.test(document.getElementById('status')?.textContent ?? ''), null, { timeout: 15000 });
    await body(page);
  } catch (e) {
    check(`${name}: ran to the end`, false, String(e.message).split('\n')[0]);
  }
  check(`${name}: no page errors`, errors.filter((e) => !/WebGPU|ERR_/.test(e)).length === 0, JSON.stringify(errors).slice(0, 300));
  await browser.close();
};
const text = (page, sel) => page.textContent(sel);

/** What a canvas shows: a hash of its pixels, and how many colours there are (a graphics demo is judged by this). */
const canvasLook = (page, id = 'gfx') => page.evaluate((id) => {
  const c = document.getElementById(id);
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 0; const colours = new Set();
  for (let i = 0; i < d.length; i += 4 * 13) { h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; colours.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); }
  return { h, colours: colours.size };
}, id);
/** The colour of one canvas pixel (device pixels; the tests run at a device pixel ratio of 1). */
const canvasPixel = (page, x, y, id = 'gfx') => page.evaluate(([id, x, y]) => [...document.getElementById(id).getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3)], [id, x, y]);

/** Typing arrives key by key and every key renders the view again: the field must stay the focused element, with every
 *  character in it.  Resolves to true, or to the observed state. */
const keepsFocus = async (page, selector, word) => {
  const field = page.locator(selector).first();
  await field.click();
  await page.keyboard.type(word, { delay: 10 });
  const state = await field.evaluate((el) => ({ value: el.value, focused: document.activeElement === el }));
  return state.value === word && state.focused ? true : JSON.stringify(state);
};

/** Controls in one row share a height and a centre line (an input beside a taller button looks misaligned). */
const aligned = (page, rowSelector) =>
  page.locator(rowSelector).first().evaluate((row) => {
    const boxes = [...row.children].map((c) => c.getBoundingClientRect());
    const heights = boxes.map((b) => Math.round(b.height)), centres = boxes.map((b) => Math.round(b.top + b.height / 2));
    const spread = (xs) => Math.max(...xs) - Math.min(...xs);
    return spread(heights) <= 1 && spread(centres) <= 1 ? true : JSON.stringify({ heights, centres });
  });

await demo('counter', async (page) => {
  const n = () => text(page, '.count-display');
  check('starts at 0', (await n()) === '0');
  await page.click('button:has-text("+")');
  await page.click('button:has-text("+")');
  check('two + → 2', (await n()) === '2');
  await page.click('button:has-text("−")');
  check('− → 1', (await n()) === '1');
  await page.click('button:has-text("Reset")');
  check('Reset → 0', (await n()) === '0');
});

await demo('todo', async (page) => {
  const hint = () => text(page, '.hint');
  check('starts empty', (await page.locator('li').count()) === 0 && (await hint()) === '0 of 0 completed');
  check('typing keeps the focus', (await keepsFocus(page, 'input[placeholder]', 'keep typing')) === true, await keepsFocus(page, 'input[placeholder]', ''));
  check('field and button are aligned', (await aligned(page, '.input-group')) === true, JSON.stringify(await aligned(page, '.input-group')));
  await page.fill('input[placeholder]', 'Buy milk');
  await page.click('button:has-text("Add")');
  check('item added', (await page.locator('li').count()) === 1 && (await text(page, 'li span')).includes('Buy milk'));
  check('input cleared', (await page.inputValue('input[placeholder]')) === '');
  await page.fill('input[placeholder]', 'Write docs');
  await page.press('input[placeholder]', 'Enter').catch(() => {});
  await page.click('button:has-text("Add")');
  check('second item', (await page.locator('li').count()) === 2);
  await page.click('li:first-child span');
  check('toggle → done', (await hint()) === '1 of 2 completed' && (await page.getAttribute('li:first-child', 'class')) === 'done');
  await page.click('li:last-child button');
  check('remove', (await page.locator('li').count()) === 1);
  await page.fill('input[placeholder]', '   ');
  await page.click('button:has-text("Add")');
  check('blank input is ignored', (await page.locator('li').count()) === 1);
});

await demo('canvas-mandelbrot', async (page) => {
  await page.click('#render-btn');
  await page.waitForFunction(() => document.getElementById('timing')?.textContent.length > 0, null, { timeout: 15000 });
  const timing = await text(page, '#timing');
  check('timing reported', /ms/.test(timing), timing);
  const painted = (id) => page.evaluate((id) => {
    const c = document.getElementById(id);
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const colours = new Set();
    for (let i = 0; i < data.length; i += 4 * 97) colours.add(data[i] + ',' + data[i + 1] + ',' + data[i + 2]);
    return colours.size;
  }, id);
  check('F# → WasmGC canvas is painted', (await painted('mandelbrot')) > 5);
  check('reference canvas is painted', (await painted('mandelbrot-js')) > 5);
  // both renderers must produce the same picture
  const same = await page.evaluate(() => {
    const px = (id) => { const c = document.getElementById(id); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
    const a = px('mandelbrot'), b = px('mandelbrot-js');
    let diff = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    return { diff, len: a.length };
  });
  check('both renderers draw the same picture', same.diff === 0, `${same.diff} of ${same.len} channel values differ`);
});

await demo('web-component', async (page) => {
  const counters = page.locator('fs-counter');
  check('three instances', (await counters.count()) === 3);
  await counters.nth(0).locator('button:has-text("+")').click();
  await counters.nth(0).locator('button:has-text("+")').click();
  await counters.nth(1).locator('button:has-text("−")').click();
  const values = await counters.evaluateAll((els) => els.map((e) => e.querySelector('span').textContent));
  check('instances count independently', values.join() === '2,-1,0', values.join());
});

await demo('realtime-pubsub', async (page) => {
  check('typing keeps the focus', (await keepsFocus(page, 'input[placeholder]', 'type here')) === true);
  check('field and button are aligned', (await aligned(page, '.input-group')) === true);
  await page.fill('input[placeholder]', 'hello bus');
  await page.click('button:has-text("Send")');
  await page.waitForSelector('li');
  check('message published and received', (await text(page, 'li')).includes('hello bus'), await text(page, 'ul'));
});

await demo('indexeddb-crud', async (page) => {
  const msg = () => page.locator('section > p').textContent();
  check('typing keeps the focus (key and value)',
    (await keepsFocus(page, 'input[placeholder="Key"]', 'some key')) === true && (await keepsFocus(page, 'input[placeholder="Value"]', 'some value')) === true);
  check('actions are a spaced row', await page.locator('.button-group').first().evaluate((row) => {
    const b = [...row.children].map((c) => c.getBoundingClientRect());
    return b.every((r, i) => i === 0 || r.left - b[i - 1].right >= 4);
  }));
  await page.fill('input[placeholder="Key"]', 'answer');
  await page.fill('input[placeholder="Value"]', '42');
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(300);
  await page.click('button:has-text("Load")');
  await page.waitForFunction(() => document.querySelector('section > p')?.textContent.includes('42'), null, { timeout: 5000 }).catch(() => {});
  check('saved value is loaded back', (await msg()).includes('42'), await msg());
  await page.click('button:has-text("List Keys")');
  await page.waitForFunction(() => document.querySelectorAll('li').length > 0, null, { timeout: 5000 }).catch(() => {});
  check('keys are listed', (await page.locator('li').allTextContents()).join().includes('answer'), (await page.locator('ul').textContent()));
  await page.click('button:has-text("Delete")');
  await page.waitForTimeout(300);
  await page.click('button:has-text("List Keys")');
  await page.waitForTimeout(300);
  check('deleted key is gone', !(await page.locator('li').allTextContents()).join().includes('answer'));
});

await demo('worker-actor', async (page) => {
  check('idle', (await text(page, 'section > p')).includes('Ready'));
  check('typing keeps the focus', (await keepsFocus(page, 'input[placeholder]', 'to the worker')) === true);
  check('field and button are aligned', (await aligned(page, '.input-group')) === true);
  await page.fill('input[placeholder]', 'ping');
  await page.click('button:has-text("Send")');
  await page.waitForFunction(() => document.querySelectorAll('li').length > 0, null, { timeout: 5000 }).catch(() => {});
  check('worker answered', (await page.locator('li').count()) > 0, await text(page, 'section'));
});

await demo('canvas-draw', async (page) => {
  // what the F# program draws, point by point (device pixels = CSS pixels here); a tolerance for the gradient and the anti-aliased edges
  const near = (got, want, tol = 8) => got.every((v, i) => Math.abs(v - want[i]) <= tol);
  const at = (x, y) => canvasPixel(page, x, y, 'scene');
  check('gradient: dark blue at the top', near(await at(2, 1), [30, 58, 138], 14), JSON.stringify(await at(2, 1)));
  check('gradient: light blue at the bottom', near(await at(2, 298), [56, 189, 248], 14), JSON.stringify(await at(2, 298)));
  check('a turned, shadowed rounded rectangle is orange in the middle', near(await at(200, 150), [245, 158, 11]), JSON.stringify(await at(200, 150)));
  check('the clip: white band inside the circle', near(await at(70, 70), [255, 255, 255]), JSON.stringify(await at(70, 70)));
  check('the clip: nothing of the band outside the circle', !near(await at(135, 70), [255, 255, 255], 30), JSON.stringify(await at(135, 70)));
  check('even-odd: the ring of the frame is red', near(await at(295, 25), [220, 38, 38]), JSON.stringify(await at(295, 25)));
  check('even-odd: the hole is not filled', !near(await at(335, 65), [220, 38, 38], 40), JSON.stringify(await at(335, 65)));
  // the curve starts at (20, 270), dashed and with round caps: some pixel of the first dash is yellow
  const yellow = await page.evaluate(() => {
    const d = document.getElementById('scene').getContext('2d').getImageData(14, 262, 16, 16).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 150 && d[i + 2] < 90) n++;
    return n;
  });
  check('the dashed curve starts with a yellow dash', yellow > 6, String(yellow));
  const white = await page.evaluate(() => {
    const d = document.getElementById('scene').getContext('2d').getImageData(20, 12, 130, 24).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) n++;
    return n;
  });
  check('the label is drawn in white', white > 60, String(white));
  const measured = await text(page, '#measured');
  const px = Number((/(\d+) px/.exec(measured) ?? [])[1]);
  check('measureText reports the width of the label', px > 100 && px < 200, measured);
  check('a second canvas is drawn into the first: green edge, white middle',
    near(await at(333, 233), [22, 163, 74]) && near(await at(350, 250), [255, 255, 255]), JSON.stringify([await at(333, 233), await at(350, 250)]));
});

await demo('plc', async (page) => {
  const tags = () => page.$$eval('#tags tr', (trs) => Object.fromEntries(trs.map((tr) => [...tr.children].map((c) => c.textContent.trim())).map((r) => [r[0], r[2]])));
  const mode = () => text(page, '#mode');
  const outputs = async () => { const t = await tags(); return ['screenMotor', 'feeder', 'washPump', 'horn'].map((n) => t[n]).join(' '); };
  const until = (fn, ms = 20000) => page.waitForFunction(fn, null, { timeout: ms });
  // the program is compiled and runs: the globals and the members of the function blocks are in the watch table
  await until(() => document.querySelectorAll('#tags tr').length > 20);
  const first = await tags();
  check('the controller runs the program that is in the editor', (await mode()) === 'RUN' && 'Plc.screenUp.ET' in first && 'eStopOk' in first, `${await mode()} ${Object.keys(first).length} tags`);
  check('nothing starts by itself', (await outputs()) === 'FALSE FALSE FALSE FALSE', await outputs());
  // start: the screen first, the feeder after the screen has run up (TON 3 s), the wash pump with the screen
  await page.click('#start');
  await until(() => document.body.innerText.includes('screenMotor') && [...document.querySelectorAll('#tags tr')].some((tr) => tr.children[0].textContent === 'screenMotor' && tr.children[2].textContent === 'TRUE'));
  const early = await tags();
  check('start: the screen and the wash pump come first, the feeder waits for the screen to run up', early.washPump === 'TRUE' && early.feeder === 'FALSE', JSON.stringify([early.screenMotor, early.feeder, early.washPump]));
  await until(() => [...document.querySelectorAll('#tags tr')].some((tr) => tr.children[0].textContent === 'feeder' && tr.children[2].textContent === 'TRUE'), 15000);
  check('then the feeder runs (TON, 3 s)', (await tags()).feeder === 'TRUE', await outputs());
  // the pond is held by a PID: its valve opens when the pond is above the set point
  await until(() => { const r = [...document.querySelectorAll('#tags tr')].find((tr) => tr.children[0].textContent === 'drainValve'); return r && Number(r.children[2].textContent) > 0; }, 15000);
  check('the PID opens the drain valve above the set point', Number((await tags()).drainValve) > 0, String((await tags()).drainValve));
  // the picture moves, and it is drawn in the colours of the brand
  const look1 = await canvasLook(page, 'plant');
  await page.waitForTimeout(800);
  check('the picture is animated', (await canvasLook(page, 'plant')).h !== look1.h);
  check('the trend has what to show', (await canvasLook(page, 'trend')).colours > 3, JSON.stringify(await canvasLook(page, 'trend')));
  // a jam: the current rises, the program trips after 2 s, the screen and the feeder stop and the horn sounds until the stop button
  await page.click('#jam');
  await until(() => [...document.querySelectorAll('#tags tr')].some((tr) => tr.children[0].textContent === 'Plc.trips.CV' && tr.children[2].textContent === '1'), 15000);
  const tripped = await tags();
  check('a jam trips the program: screen and feeder off', tripped.screenMotor === 'FALSE' && tripped.feeder === 'FALSE', JSON.stringify([tripped.screenMotor, tripped.feeder, tripped['Plc.trips.CV']]));
  await page.click('#jam');
  // forcing: an output held over the program, and let go again
  await page.selectOption('#tag', 'washPump');
  await page.fill('#value', 'TRUE');
  await page.click('#force');
  await page.waitForTimeout(700);
  check('a forced output holds over the program', (await tags()).washPump === 'TRUE' && /forced/.test(await text(page, '#tags')) && /forced/.test(await text(page, '#forceMsg')), await text(page, '#forceMsg'));
  await page.click('#releaseAll');
  await page.waitForTimeout(700);
  check('release lets go', !/forced/.test(await text(page, '#tags')), await text(page, '#forceMsg'));
  // a mistake in the text is reported with its place and nothing changes
  const good = await page.inputValue('#source');
  await page.fill('#source', good.replace('feeder := request.Q1', 'feeder := request.Q1 +'));
  await page.click('#download');
  check('a mistake is named with its line and column, and the controller goes on', /mistake/.test(await text(page, '#verdict')) && /\d+:\d+/.test(await text(page, '#problems')) && (await mode()) === 'RUN', await text(page, '#verdict') + ' ' + await text(page, '#problems'));
  // an online change keeps the state: the counter of trips is still there after a new text is downloaded
  await page.fill('#source', good.replace('T#3s', 'T#4s'));
  await page.click('#download');
  await page.waitForTimeout(500);
  check('an online change keeps the state', /online change/.test(await text(page, '#log')) && (await tags())['Plc.trips.CV'] === '1', await text(page, '#log'));
  // a fault: the task is restarted, faults again, and the supervisor gives up; the outputs go to their safe state
  await page.click('#original');
  await page.click('#fault');
  await page.click('#download');
  await until(() => document.getElementById('mode')?.textContent.trim() === 'FAILED', 15000);
  const log = await text(page, '#log');
  check('a program that faults: restarted, then the supervisor gives up (FAILED)', /restarted/.test(log) && /given up/.test(log) && /division by zero/i.test(log), log);
  check('the outputs are in their safe state', (await outputs()) === 'FALSE FALSE FALSE FALSE', await outputs());
  // reset, the original program, run: the plant can be started again
  await page.click('#reset');
  await page.click('#original');
  await page.click('#download');
  await page.click('#run');
  await until(() => document.getElementById('mode')?.textContent.trim() === 'RUN');
  check('reset, download and run: the controller is back', (await mode()) === 'RUN', await mode());
});

await demo('scada', async (page) => {
  const rows = () => page.$$eval('#tags tr', (trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent.trim())));
  const attention = () => text(page, '#attention');
  let first = await rows();
  check('mining: five tags, all normal at the start', first.length === 5 && first.every((r) => r[2] === 'normal'), JSON.stringify(first));
  check('mining: the tags are the ones of a crushing circuit', ['Hopper level', 'Crusher current', 'Belt speed', 'Belt load', 'Stockpile'].every((n, i) => first[i][0] === n), JSON.stringify(first.map((r) => r[0])));
  // the picture is drawn in the colours of the brand that the page has: the readings of normal tags are outlined in the success colour
  const brand = await page.evaluate(() => Object.fromEntries(['--fw-success', '--fw-primary', '--fw-danger'].map((n) => [n, getComputedStyle(document.documentElement).getPropertyValue(n).trim()])));
  check('the page has the brand tokens (tokens.css)', brand['--fw-primary'] === '#6d28d9' && /^#[0-9a-f]{6}$/.test(brand['--fw-success']), JSON.stringify(brand));
  const near = async (hex) => page.evaluate((hex) => {
    const c = document.getElementById('plant'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - want[0]) < 12 && Math.abs(d[i + 1] - want[1]) < 12 && Math.abs(d[i + 2] - want[2]) < 12) n++;
    return n;
  }, hex);
  check('the picture shows the success colour of the brand (the outlines of the readings)', (await near(brand['--fw-success'])) > 200, String(await near(brand['--fw-success'])));
  // the process moves: a value is not the same a moment later, and the picture changes with it
  const look1 = await canvasLook(page, 'plant');
  await page.waitForTimeout(1200);
  const second = await rows();
  check('the readings move with time', second[1][1] !== first[1][1] || second[0][1] !== first[0][1], JSON.stringify([first[1], second[1]]));
  check('the picture is animated', (await canvasLook(page, 'plant')).h !== look1.h);
  // pause stops the clock
  await page.click('#pause');
  const c1 = await text(page, '#clock'); await page.waitForTimeout(1600); const c2 = await text(page, '#clock');
  check('pause stops the plant', c1 === c2, `${c1} / ${c2}`);
  await page.click('#pause');
  // a fault: the crusher draws more current, the belt stops, the hopper fills, and the alarms of the tags follow
  await page.click('#provoke');
  await page.waitForFunction(() => /^\d+ alarms? needs? attention/.test(document.getElementById('attention')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {});
  const alarmed = await rows();
  check('the fault raises alarms that wait for a person', /^\d+ alarms? needs? attention/.test(await attention()) && alarmed.some((r) => /to acknowledge/.test(r[2])), JSON.stringify(alarmed));
  check('the alarm is named with its words, not with a colour alone', alarmed.some((r) => /high|low/.test(r[2])), JSON.stringify(alarmed.map((r) => r[2])));
  // the first alarm may be a warning (high, low); the danger colour comes when the fault has grown to the second limit
  let danger = 0;
  for (let i = 0; i < 20 && danger <= 100; i++) { await page.waitForTimeout(500); danger = await near(brand['--fw-danger']); }
  check('the picture shows the danger colour of the brand (an alarm)', danger > 100, String(danger));
  check('the alarm log says what happened', (await page.locator('#log li').count()) > 0, await text(page, '#log'));
  // pause first: a fault that is still growing raises one more alarm a moment after the others were acknowledged
  await page.click('#pause');
  await page.waitForTimeout(500);
  await page.click('#acknowledge');
  await page.waitForTimeout(700);
  check('acknowledging takes the alarms off the list of what needs a person', /No alarm needs attention/.test(await attention()), await attention());
  // the other plants
  await page.click('#board');
  await page.waitForTimeout(600);
  const board = await rows();
  check('the board line: its own tags', board[1][0] === 'Steam pressure' && /Corrugated board line/.test(await text(page, '#clock')), JSON.stringify(board.map((r) => r[0])));
  await page.click('#bottling');
  await page.waitForTimeout(600);
  const bottling = await rows();
  check('the bottling line: its own tags', bottling[1][0] === 'Lye bath' && /Bottle washing/.test(await text(page, '#clock')), JSON.stringify(bottling.map((r) => r[0])));
  check('no tag shows a negative speed', bottling.every((r) => !/^-/.test(r[1])), JSON.stringify(bottling));
  await page.click('#sand');
  await page.waitForTimeout(600);
  const sand = await rows();
  check('the sand sorting plant: its own tags', sand[0][0] === 'Feed rate' && sand[2][0] === 'Wash water' && /Sand sorting plant/.test(await text(page, '#clock')), JSON.stringify(sand.map((r) => r[0])));
  // the plant was paused for the acknowledgement above: it runs again
  if ((await text(page, '#pause')) === 'Resume') await page.click('#pause');
  // a screen that blinds with wet clay: the water falls short and the screen draws more; the alarms say it in words
  await page.click('#provoke');
  await page.waitForFunction(() => [...document.querySelectorAll('#tags tr')].some((tr) => /Wash water|Screen current/.test(tr.children[0].textContent) && /(high|low)/.test(tr.children[2].textContent)), null, { timeout: 15000 }).catch(() => {});
  const blinded = await rows();
  check('the sand plant: a blinded screen raises its alarms, with words', blinded.some((r) => /Wash water|Screen current/.test(r[0]) && /(high|low)/.test(r[2])), JSON.stringify(blinded));
});

await demo('webgpu-direct', async (page) => {
  const read = (sel) => page.evaluate((sel) => document.querySelector(sel)?.textContent ?? '', sel);
  const until = (sel, re) => page.waitForFunction(([sel, re]) => new RegExp(re).test(document.querySelector(sel)?.textContent ?? ''), [sel, re], { timeout: 20000 });
  await until('#gpu', 'ready|WebGPU');
  check('a WebGPU device was had (SwiftShader)', /device ready/.test(await read('#gpu')), await read('#gpu'));

  // compute through text: 1..8 go in as text, are squared on the GPU and come back as text
  await until('#squares', 'squares: ');
  check('compute through text: the squares of 1..8', (await read('#squares')) === 'squares: 1,4,9,16,25,36,49,64', await read('#squares'));

  // compute through the module's linear memory: 1024 numbers in, squared on the GPU, back in memory, summed by the module
  await until('#memory-sum', 'sum of squares');
  const n = 1024, want = (n - 1) * n * (2 * n - 1) / 6;
  check('compute through linear memory: the sum of the squares of 0..1023', (await read('#memory-sum')) === `sum of squares: ${want}`, `${await read('#memory-sum')} (want ${want})`);

  // the triangle drawn into a texture (nothing is presented) and read back: the render pipeline, the vertex buffer, the uniform and the bind group by pixels
  await until('#offscreen', 'offscreen pixels');
  const text = await read('#offscreen');
  const pixel = (name) => (new RegExp(`${name}=(\\d+),(\\d+),(\\d+),(\\d+)`).exec(text) ?? []).slice(1).map(Number);
  const [corner, middle, top] = [pixel('corner'), pixel('middle'), pixel('top')];
  const near = (got, want, tol) => got.length === want.length && got.every((v, i) => Math.abs(v - want[i]) <= tol);
  check('the texture is cleared to the dark blue outside the triangle', near(corner, [13, 18, 38, 255], 2), text);
  // at angle 0 the middle is red 46 %, green and blue 27 % each: (118, 69, 69)
  check('the middle of the triangle is the blend of the three vertex colours', near(middle, [118, 69, 69, 255], 10), text);
  check('near the top vertex the triangle is red', top[0] > 200 && top[1] < 45 && top[2] < 45 && top[3] === 255, text);

  // the animation, last: a uniform written every frame, presented on the canvas when the button is pressed. A software adapter loses its device when a
  // canvas is presented again and again (measured with plain WebGPU), so what is judged is that the loop ran and either goes on or says why it stopped.
  await page.click('#animate');
  await until('#canvas-status', 'drawing|lost');
  await page.waitForTimeout(1000);
  const frames = Number((/\d+/.exec(await read('#frames')) ?? ['0'])[0]);
  const status = await read('#canvas-status');
  check('the animation ran: frames were drawn, and it goes on or says why it stopped', frames >= 1 && /drawing|lost/.test(status), `${frames} frames; ${status}`);
  console.log(`  (animation: ${frames} frames; ${status})`);
}, GPU_FLAGS);

await demo('webgpu-basic', async (page) => {
  await page.click('button:has-text("Check WebGPU")');
  await page.waitForTimeout(500);
  const status = await text(page, 'section > p');
  check('reports WebGPU availability', /WebGPU/i.test(status) && !/Checking/.test(status), status);
});

await demo('full-dashboard', async (page) => {
  const await_text = () => 'the clock did not move';
  const tab = (name) => page.click(`nav button:has-text("${name}")`);
  check('opens on Counter', (await text(page, '.count-display')) === '0');
  await page.click('button:has-text("+")');
  check('counter tab counts', (await text(page, '.count-display')) === '1');
  check('tabs are one centred row', await page.locator('nav.button-group').count() === 1 && (await page.locator('nav.button-group').evaluate((n) => getComputedStyle(n).justifyContent)) === 'center');
  await tab('Todo');
  check('typing keeps the focus', (await keepsFocus(page, 'input[placeholder]', 'dashboard todo')) === true);
  check('field and button are aligned', (await aligned(page, '.input-group')) === true);
  await page.fill('input[placeholder]', 'from the dashboard');
  await page.click('button:has-text("Add")');
  check('todo tab adds', (await page.locator('li').allTextContents()).join().includes('from the dashboard'));
  await tab('Pub/Sub');
  await page.fill('input[placeholder]', 'bus message');
  await page.click('button:has-text("Send")');
  check('pub/sub tab delivers', (await page.locator('li').allTextContents()).join().includes('bus message'));
  await tab('Storage');
  const inputs = page.locator('input');
  await inputs.nth(0).fill('k');
  await inputs.nth(1).fill('v');
  await page.click('button:has-text("Save")');
  await page.click('button:has-text("Load")');
  check('storage tab round-trips', (await text(page, '#dashboard-root')).includes('Loaded: k = v'));
  check('and it went through localStorage of the page, which the module reached by its name (no glue)', await page.evaluate(() => localStorage.getItem('k')) === 'v');
  await page.waitForFunction(() => /Uptime: [1-9]/.test(document.getElementById('dashboard-root')?.textContent ?? ''), null, { timeout: 5000 }).then(() => check('the header clock ticks: setInterval, reached by its name', true), () => check('the header clock ticks: setInterval, reached by its name', false, await_text()));
  await tab('Counter');
  check('state survives tab switches', (await text(page, '.count-display')) === '1');
});

// The accounting grid (F# project of fsharp-wasm-accounting): a million journal lines as a pivot table, on one canvas; the module's own tests drive it (its repository's tests/e2e/grid.mjs), this
// checks that the page on the site loads it, paints it, and that a click on a caret changes what is drawn.  Skipped when this build did not include it.
if ((await fetch(`${base}/demos/accounting-grid/index.html`)).ok)
  await demo('accounting-grid', async (page) => {
    await page.setViewportSize({ width: 1400, height: 1500 });
    await page.waitForFunction(() => window.__module?.exports?.lines || document.getElementById('gfx')?.width > 0, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const box = await page.locator('#gfx').boundingBox();
    const look = () => canvasLook(page);
    const first = await look();
    check('the pivot table is painted', first.colours > 12, `${first.colours} colours`);
    const before = first.h;
    await page.mouse.click(box.x + 16 + 30, box.y + 182 + 32 + 2 * 28 + 14);        // the caret of the group "Product sales"
    await page.waitForTimeout(400);
    check('a click on the caret of a group opens it: another picture', (await look()).h !== before);
  });

// The forecast (F# project of fsharp-wasm-accounting): the whole screen is the application; its own tests drive it (its repository's tests/e2e/forecast.mjs), this checks that the page on the
// site loads it and makes a forecast.  Skipped when this build did not include it.
if ((await fetch(`${base}/demos/forecast/index.html`)).ok)
  await demo('forecast', async (page) => {
    await page.setViewportSize({ width: 390, height: 740 });
    await page.waitForFunction(() => window.__module?.exports?.made, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(800);
    const before = await canvasLook(page);
    check('the start page is painted', before.colours > 4, `${before.colours} colours`);
    await page.locator('#gfx').focus();
    const box = await page.locator('#gfx').boundingBox();
    await page.mouse.click(box.x + 195, box.y + 531);                             // "Create forecast"
    await page.waitForTimeout(600);
    check('a forecast is made', (await page.evaluate(() => Number(window.__module.exports.made()))) === 1);
  });

// The SaaS boilerplate (F# project of fsharp-wasm-saas) and the storefront with its cockpit (fsharp-wasm-ecommerce): products on one canvas; their own tests drive them (tests/e2e of their repositories), this
// checks that their pages on the site load them and paint them, and that a press on a button changes what is drawn.  Skipped when this build did not include them.
if ((await fetch(`${base}/demos/saas/index.html`)).ok)
  await demo('saas', async (page) => {
    await page.setViewportSize({ width: 1400, height: 1500 });
    await page.waitForFunction(() => document.getElementById('gfx')?.width > 0, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const box = await page.locator('#gfx').boundingBox();
    const first = await canvasLook(page);
    check('the sign-in page is painted', first.colours > 8, `${first.colours} colours`);
    await page.mouse.click(box.x + box.width / 2, box.y + 380);                      // somewhere on the card: a press that is no harm
    await page.waitForTimeout(300);
    check('and the module is still there after a press', (await canvasLook(page)).colours > 8);
  });
if ((await fetch(`${base}/demos/storefront/index.html`)).ok)
  await demo('storefront', async (page) => {
    await page.setViewportSize({ width: 1400, height: 1500 });
    await page.waitForFunction(() => document.getElementById('gfx')?.width > 0, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const box = await page.locator('#gfx').boundingBox();
    const first = await canvasLook(page);
    check('the product page is painted', first.colours > 8, `${first.colours} colours`);
    await page.mouse.click(box.x + 258, box.y + 36);                                 // the Cockpit button of the bar
    await page.waitForTimeout(400);
    check('a press on the Cockpit button shows the orders: another picture', (await canvasLook(page)).h !== first.h);
  });

// The widget editor (F# project of fsharp-wasm-ide) draws everything on one canvas, so it is driven by pointer and key
// events at canvas coordinates and judged by what the canvas shows.  Skipped when this build did not include it.
if ((await fetch(`${base}/demos/widget-editor/index.html`)).ok)
  await demo('widget-editor', async (page) => {
    // the canvas (760 px) has to fit the viewport below the page's bar and heading, or the page scrolls when it takes the focus and the coordinates measured here are stale
    await page.setViewportSize({ width: 1280, height: 1200 });
    await page.waitForTimeout(500);
    const box = await page.locator('#gfx').boundingBox();
    const at = (x, y) => [box.x + x, box.y + y];
    const look = () => canvasLook(page);
    const changed = async (name, act) => { const before = (await look()).h; await act(); await page.waitForTimeout(300); check(name, (await look()).h !== before); };

    const first = await look();
    check('the interface is painted', first.colours > 8, `${first.colours} colours`);
    await changed('Label from the palette is added', () => page.mouse.click(...at(116, 143)));
    await changed('the selected button is dragged', async () => {
      await page.mouse.move(...at(574, 490)); await page.mouse.down();
      await page.mouse.move(...at(650, 545), { steps: 8 }); await page.mouse.up();
    });
    await changed('preview hides the editing chrome', () => page.mouse.click(...at(1092, 22)));
    await changed('preview is left again', () => page.mouse.click(...at(1092, 22)));
    await changed('the code button shows the generated F#', () => page.mouse.click(...at(1058, 22)));
    await page.mouse.click(...at(1058, 22)); await page.waitForTimeout(200);
    await changed('typing in the inspector edits the element', async () => {
      await page.mouse.click(...at(1040, 244)); await page.waitForTimeout(150);
      for (const ch of 'ok') { await page.keyboard.press(ch); await page.waitForTimeout(40); }
    });
    check('the canvas keeps the focus while typing', await page.evaluate(() => document.activeElement?.id === 'gfx'));
  });

// The scene gallery: the module names its thirteen scenes and the page builds its tabs from them.  Every scene is a pure
// function of time and size, so the canvas can be judged: scenes differ from each other, a static one stands still, an
// animated one moves, hover and click change the interaction scene, the colour matrices of the layers scene change colours.
if ((await fetch(`${base}/demos/graphics-gallery/index.html`)).ok)
  await demo('graphics-gallery', async (page) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    const tabs = page.locator('#scenes button');
    const selected = () => tabs.evaluateAll((bs) => bs.findIndex((b) => b.getAttribute('aria-selected') === 'true'));
    const open = async (i) => { await tabs.nth(i).click(); await page.waitForTimeout(200); };
    const look = () => canvasLook(page);

    const titles = await tabs.allTextContents();
    check('the module announces thirteen scenes', titles.length === 13 && titles[0] === 'Shapes' && titles[12] === 'Stress', titles.join());

    const looks = [];
    for (let i = 0; i < titles.length; i++) { await open(i); looks.push(await look()); }
    check('every scene is painted', looks.every((l) => l.colours > 100), looks.map((l) => l.colours).join());
    check('every scene looks different', new Set(looks.map((l) => l.h)).size === 13);
    check('the selected tab and the address follow', (await selected()) === 12 && (await page.evaluate(() => location.hash)) === '#stress');

    await page.locator('#gfx').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Home');   await page.waitForTimeout(100);
    check('Home selects the first scene', (await selected()) === 0);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
    check('→ moves on', (await selected()) === 2 && (await page.evaluate(() => location.hash)) === '#gradients');
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(100);
    check('← moves back', (await selected()) === 1);
    await page.keyboard.press('End');    await page.waitForTimeout(100);
    check('End selects the last scene', (await selected()) === 12);

    await open(0);                                              // static: drawn when something changes, not on every frame
    const still = (await look()).h; await page.waitForTimeout(300);
    check('a static scene stands still', (await look()).h === still);
    await open(9);                                              // Animation
    const moving = (await look()).h; await page.waitForTimeout(300);
    check('an animated scene moves', (await look()).h !== moving);

    await open(10);                                             // Interaction: "Hover me" (40..190 x 100..144), "Click me" (210..360)
    const box = await page.locator('#gfx').boundingBox();
    const idle = (await look()).h;
    await page.mouse.move(box.x + 115, box.y + 122); await page.waitForTimeout(150);
    const hovered = (await look()).h;
    check('hovering a button changes it', hovered !== idle);
    await page.mouse.move(box.x + 285, box.y + 122); await page.waitForTimeout(150);
    const overClick = (await look()).h;                         // hover moved to the second button; nothing else changes while it rests
    await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(150);
    check('clicking counts (only the "clicks:" label changes)', (await look()).h !== overClick);

    await open(7);                                              // Layers: original / grayscale / sepia / invert swatches at y = 360
    const [orig, gray, sepia, invert] = await Promise.all([24, 174, 324, 474].map((x) => canvasPixel(page, x + 8, 372)));
    const near = (a, b, tol = 4) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
    const [r, g, b] = orig, lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    check('the original swatch is blue', near(orig, [59, 130, 246]), String(orig));
    check('grayscale matrix: grey, by luminance', near(gray, [lum, lum, lum]), `${gray} expected ${lum}`);
    check('sepia matrix: warm brown', near(sepia, [0.393 * r + 0.769 * g + 0.189 * b, 0.349 * r + 0.686 * g + 0.168 * b, 0.272 * r + 0.534 * g + 0.131 * b].map(Math.round)), String(sepia));
    check('invert matrix: the complement', near(invert, [255 - r, 255 - g, 255 - b]), String(invert));

    await page.goto(`${base}/demos/graphics-gallery/#layers`);      // a link names a scene
    await page.waitForFunction(() => /Loaded/.test(document.getElementById('status')?.textContent ?? ''));
    await page.waitForTimeout(300);
    check('#layers opens the Layers scene', (await selected()) === 7);
  });

server.close();
const failed = failures();
console.log(failed ? `\n${failed} check(s) failed` : '\nall e2e checks passed');
process.exit(failed ? 1 : 0);
