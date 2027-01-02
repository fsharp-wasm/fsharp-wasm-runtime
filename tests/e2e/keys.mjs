// End-to-end: what runtime/gfx.js tells a module about the keyboard, without a compiled module.   node tests/e2e/keys.mjs
// A module that exports `onText` is told what a person types as text (the character, with the layout, Shift, Caps Lock and AltGr applied), and the other keys as keys;
// a module that does not gets every key as a key.  The events are the ones a browser makes: AltGr is Ctrl+Alt with the AltGraph state on Windows, Option is Alt on a Mac.
import { fileURLToPath } from 'node:url';
import { serve, launch, checker } from './lib.mjs';

const { server, base } = await serve(fileURLToPath(new URL('../..', import.meta.url)));
const { check, failures } = checker();
const { browser, page, errors } = await launch();
await page.goto(`${base}/tests/e2e/keys.html`);

const heard = await page.evaluate(async () => {
  const { mount, pendingKey } = await import('/runtime/gfx.js');
  const noop = () => {};
  // every run has a canvas of its own: what mount returns does not take the key listeners off
  let n = 0;
  const run = (withText, steps) => {
    const canvas = document.createElement('canvas');
    canvas.id = `gfx${n++}`; canvas.width = canvas.height = 100;
    document.body.append(canvas);
    const log = [];
    const exports = { onResize: noop, onPointer: noop, onWheel: noop, frame: noop, onKey: (kind) => log.push(`key${kind}:${pendingKey()}`) };
    if (withText) exports.onText = () => log.push(`text:${pendingKey()}`);
    if (withText === 'editor') { exports.onModifiers = (m) => log.push(`mods:${m}`); exports.onChord = () => log.push(`chord:${pendingKey()}`); exports.onPointer = (k, x, y, b) => log.push(`pointer${k}`); }
    const stop = mount({ exports }, canvas.id);
    const press = (init) => { canvas.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })); };
    const release = (init) => { canvas.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, cancelable: true, ...init })); };
    steps(press, release, canvas);
    stop();
    return log;
  };

  const withText = run(true, (press, release) => {
    press({ key: 'H', shiftKey: true });                                       // Shift or Caps Lock: the character
    press({ key: '.' }); press({ key: '?', shiftKey: true }); press({ key: '"', shiftKey: true });
    press({ key: 'ä' }); press({ key: 'ß' }); press({ key: 'é' }); press({ key: '€' });
    press({ key: '@', ctrlKey: true, altKey: true, modifierAltGraph: true });   // AltGr on Windows and Linux
    press({ key: '{', altKey: true });                                          // Option on a Mac
    press({ key: 'f', altKey: true });                                          // Alt+F: a shortcut of the browser, not an f
    press({ key: 'c', ctrlKey: true });                                         // Ctrl+C
    press({ key: 'c', metaKey: true });                                         // Cmd+C
    press({ key: 'c', ctrlKey: true, altKey: true });                           // Ctrl+Alt+C without AltGr: not text
    release({ key: 'H' });                                                      // a key up of text is not sent
    press({ key: ' ' }); press({ key: 'Backspace' }); press({ key: 'ArrowLeft' }); press({ key: 'Enter' });
    press({ key: 'Dead' });
    press({ key: 'z', ctrlKey: true });                                         // the editing shortcuts are the module's
  });
  // an editor: the modifier keys are told when they change, before the event that carries them, and its chords are sent as chords
  const editor = run('editor', (press, release, canvas) => {
    press({ key: 'c', ctrlKey: true });                                         // Ctrl+C: the state first, then the chord
    release({ key: 'c', ctrlKey: true });
    press({ key: 'A', ctrlKey: true, shiftKey: true });                         // Ctrl+Shift+A
    press({ key: '+', metaKey: true }); press({ key: '-', ctrlKey: true }); press({ key: '0', ctrlKey: true });
    press({ key: 'Enter', ctrlKey: true }); press({ key: 'm', ctrlKey: true });
    press({ key: 'f', ctrlKey: true });                                         // Ctrl+F is the browser's: not a chord
    press({ key: 'c', ctrlKey: true, altKey: true });                           // Ctrl+Alt+C: not a chord
    press({ key: 'z', ctrlKey: true });                                         // Ctrl+Z stays Undo
    press({ key: ' ', code: 'Space' });                                         // the space bar is held: bit 8
    release({ key: ' ', code: 'Space' });
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, shiftKey: true, clientX: 5, clientY: 5 }));      // Shift on a pointer event
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -100 }));      // a pinch is a wheel with Ctrl
  });
  const without = run(false, (press, release) => { press({ key: 'H' }); release({ key: 'H' }); press({ key: '.' }); });
  return { withText, without, editor };
});

// a module that answers `onKey` with 0 leaves the key to the browser, one that answers nothing takes it (as before), and `onBlur` is called when the canvas loses the focus
const taken = await page.evaluate(async () => {
  const { mount, pendingKey } = await import('/runtime/gfx.js');
  const noop = () => {};
  let n = 200;
  const make = (extra) => {
    const canvas = document.createElement('canvas');
    canvas.id = `gfx${n++}`; canvas.width = canvas.height = 100;
    document.body.append(canvas);
    const stop = mount({ exports: { onResize: noop, onPointer: noop, onWheel: noop, frame: noop, ...extra } }, canvas.id);
    return { canvas, stop };
  };
  const prevented = (canvas, kind, key) => !canvas.dispatchEvent(new KeyboardEvent(kind, { bubbles: true, cancelable: true, key }));
  const legacy = make({ onKey: noop });
  const picky = make({ onKey: () => (pendingKey() === 'ArrowLeft' ? 1 : 0) });
  const blurs = [];
  const game = make({ onKey: noop, onBlur: () => blurs.push('blur') });
  const out = {
    legacyTab: prevented(legacy.canvas, 'keydown', 'Tab'),
    pickyLeft: prevented(picky.canvas, 'keydown', 'ArrowLeft'),
    pickyLeftUp: prevented(picky.canvas, 'keyup', 'ArrowLeft'),
    pickyTab: prevented(picky.canvas, 'keydown', 'Tab'),
    pickyEscape: prevented(picky.canvas, 'keydown', 'Escape'),
    // the keys of the browser stay the browser's for a module that answers nothing: F11 is its fullscreen, F5 its reload; a letter and Tab are still the module's
    legacyF11: prevented(legacy.canvas, 'keydown', 'F11'),
    legacyF5: prevented(legacy.canvas, 'keydown', 'F5'),
    legacyVolume: prevented(legacy.canvas, 'keydown', 'AudioVolumeUp'),
    legacyLetter: prevented(legacy.canvas, 'keydown', 'q'),
    legacyF2Heard: (() => { const heard = []; const m = make({ onKey: () => heard.push(pendingKey()) }); prevented(m.canvas, 'keydown', 'F2'); m.stop(); return heard.join(); })(),
    ownsF5: (() => { const m = make({ onKey: () => (pendingKey() === 'F5' ? 1 : 0) }); const r = prevented(m.canvas, 'keydown', 'F5'); m.stop(); return r; })(),
    pickyF11: prevented(picky.canvas, 'keydown', 'F11'),
  };
  const wheel = (c) => !c.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100 }));
  const scrolls = make({ onKey: noop, onWheel: () => 0 });
  out.wheelLeft = wheel(scrolls.canvas);
  out.wheelTaken = wheel(legacy.canvas);
  scrolls.stop();
  game.canvas.dispatchEvent(new FocusEvent('blur'));
  game.canvas.dispatchEvent(new FocusEvent('blur'));
  out.blurs = blurs;
  legacy.stop(); picky.stop(); game.stop();
  return out;
});

// the on-screen keyboard: a finger that taps a field of a module that says so types into a field of the page; a mouse, a drag and a module without `keyboard` do not
const soft = await page.evaluate(async () => {
  const { mount, pendingKey } = await import('/runtime/gfx.js');
  const noop = () => {};
  const canvas = document.createElement('canvas');
  canvas.id = 'gfx-soft'; canvas.width = canvas.height = 100;
  document.body.append(canvas);
  const log = [];
  let mode = 2;
  canvas.setPointerCapture = noop;                                              // no real pointer is behind these events
  const stop = mount({ exports: { onResize: noop, onPointer: noop, onWheel: noop, frame: noop, onBlur: () => log.push('blur'), keyboard: () => mode,
                                  onText: () => log.push(`text:${pendingKey()}`), onKey: () => log.push(`key:${pendingKey()}`) } }, canvas.id);
  const tap = (pointerType, dy = 0) => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType, clientX: 20, clientY: 20 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerType, clientX: 20, clientY: 20 + dy }));
  };
  const field = () => canvas.nextElementSibling;
  const typed = (value) => { field().value = value; field().dispatchEvent(new Event('input')); };
  const out = {};
  tap('mouse'); out.mouse = document.activeElement === canvas;
  tap('touch', 40); out.drag = document.activeElement === canvas;
  tap('touch'); out.open = document.activeElement === field(); out.inputMode = field().inputMode;
  out.kept = !canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));   // the press a browser makes up after a finger
  typed(' Lu'); typed(' Lus'); typed(' Lux'); typed(' Lu'); typed(' '); typed('');     // composed, corrected, taken back, and once more than was typed here
  field().dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter' }));
  // a hardware keyboard on a touch device: the keys that are not text go to the module, the field's caret stays; text, Backspace and the space bar are the input event's
  const arrow = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowLeft' });
  field().dispatchEvent(arrow); out.arrowHeld = arrow.defaultPrevented;
  for (const init of [{ key: 'Escape' }, { key: 'a' }, { key: 'Backspace' }, { key: ' ' }, { key: 'Process' }, { key: 'Ä', isComposing: true }]) field().dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
  mode = 0; tap('touch'); out.closed = document.activeElement === canvas;
  stop();
  out.removed = canvas.nextElementSibling !== null && canvas.nextElementSibling.tagName === 'INPUT';
  return { ...out, log };
});

// what points: told when it changes, before the pointer event of it
const pointers = await page.evaluate(async () => {
  const { mount } = await import('/runtime/gfx.js');
  const noop = () => {};
  const canvas = document.createElement('canvas');
  canvas.id = 'gfx-pointer'; canvas.width = canvas.height = 100;
  document.body.append(canvas);
  canvas.setPointerCapture = noop;
  const log = [];
  const stop = mount({ exports: { onResize: noop, onKey: noop, onWheel: noop, frame: noop, onFinger: (f) => log.push(`finger${f}`), onPointer: (k) => log.push(`pointer${k}`) } }, canvas.id);
  const send = (type, pointerType) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType, clientX: 5, clientY: 5 }));
  send('pointermove', 'mouse'); send('pointerdown', 'touch'); send('pointermove', 'touch'); send('pointerdown', 'pen'); send('pointerdown', 'mouse');
  stop();
  return log;
});

// a screen whose own pointer is a finger: said at once, and once
const handheld = await browser.newContext({ hasTouch: true, isMobile: true });
const small = await handheld.newPage();
await small.goto(`${base}/tests/e2e/keys.html`);
const atOnce = await small.evaluate(async () => {
  const { mount } = await import('/runtime/gfx.js');
  const noop = () => {};
  const canvas = document.createElement('canvas');
  canvas.id = 'gfx-handheld'; canvas.width = canvas.height = 100;
  document.body.append(canvas);
  canvas.setPointerCapture = noop;
  const log = [];
  const stop = mount({ exports: { onResize: noop, onKey: noop, onWheel: noop, frame: noop, onFinger: (f) => log.push(`finger${f}`), onPointer: (k) => log.push(`pointer${k}`) } }, canvas.id);
  const before = [...log];
  canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', clientX: 5, clientY: 5 }));
  stop();
  return { before, after: log };
});
await handheld.close();

// less motion: said at once, and again when the person changes their mind; not after the module is taken down
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.evaluate(async () => {
  const { mount } = await import('/runtime/gfx.js');
  const noop = () => {};
  const canvas = document.createElement('canvas');
  canvas.id = 'gfx-calm'; canvas.width = canvas.height = 100;
  document.body.append(canvas);
  window.calmLog = [];
  window.calmStop = mount({ exports: { onResize: noop, onKey: noop, onWheel: noop, frame: noop, onPointer: noop, onReducedMotion: (v) => window.calmLog.push(v) } }, canvas.id);
});
const told = async (reducedMotion) => { await page.emulateMedia({ reducedMotion }); await page.waitForTimeout(50); return page.evaluate(() => [...window.calmLog]); };
const calm = { atOnce: await page.evaluate(() => [...window.calmLog]), changed: await told('no-preference') };
await page.evaluate(() => window.calmStop());
calm.stopped = await told('reduce');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check('a module that exports onReducedMotion is told at once and on a change, and nothing after it is stopped', same(calm, { atOnce: [1], changed: [1, 0], stopped: [1, 0] }), JSON.stringify(calm));
check('on a screen whose own pointer is a finger a module is told so before anything is touched, and once', same(atOnce, { before: ['finger1'], after: ['finger1', 'pointer0'] }), JSON.stringify(atOnce));
check('a module that exports onFinger is told finger (1) or mouse and pen (0) when that changes, before the pointer event',
  same(pointers, ['finger0', 'pointer2', 'finger1', 'pointer0', 'pointer2', 'finger0', 'pointer0', 'pointer0']), JSON.stringify(pointers));
check('a mouse and a drag leave the focus on the canvas; a tap of a finger focuses the field, with the keyboard the module asked for; a tap elsewhere gives it back',
  soft.mouse && soft.drag && soft.open && soft.kept && soft.inputMode === 'decimal' && soft.closed && !soft.removed, JSON.stringify(soft));
check('what the keyboard types is told as text and Backspace: composed, corrected and taken back; Enter is a key; the canvas did not lose the focus to anyone else',
  same(soft.log.slice(0, 9), ['text:Lu', 'text:s', 'key:Backspace', 'text:x', 'key:Backspace', 'key:Backspace', 'key:Backspace', 'key:Backspace', 'key:Enter']), JSON.stringify(soft.log));
check('a hardware keyboard while the field has the focus: Tab, Escape and the arrows are told as keys (the arrows keep the field\'s caret); typed text, Backspace, the space bar and a composition are left to the input event',
  same(soft.log.slice(9, 11), ['key:ArrowLeft', 'key:Escape']) && soft.arrowHeld && soft.log.length === 11, JSON.stringify(soft.log));
check('with onText: the characters are text, a key up of them is not sent, the other keys are keys',
  same(heard.withText, ['text:H', 'text:.', 'text:?', 'text:"', 'text:ä', 'text:ß', 'text:é', 'text:€', 'text:@', 'text:{',
                        'key0: ', 'key0:Backspace', 'key0:ArrowLeft', 'key0:Enter', 'key0:Dead', 'key0:Undo']),
  JSON.stringify(heard.withText));
check('Alt+F, Ctrl+C, Cmd+C and Ctrl+Alt+C (no AltGr) are the browser\'s: nothing is sent',
  !heard.withText.some((s) => /f$|c$|C$/.test(s)));
check('without onText every key is a key, as before', same(heard.without, ['key0:H', 'key1:H', 'key0:.']), JSON.stringify(heard.without));
check('an editor is told the modifier keys when they change, before the event that carries them, and gets its chords as chords (the others stay the browser\'s)',
  same(heard.editor, ['mods:2', 'chord:Ctrl+C', 'mods:3', 'chord:Ctrl+Shift+A', 'mods:2', 'chord:Ctrl+Plus', 'chord:Ctrl+Minus', 'chord:Ctrl+0', 'chord:Ctrl+Enter', 'chord:Ctrl+M', 'mods:6', 'mods:2', 'key0:Undo',
                         'mods:8', 'key0: ', 'mods:0', 'key1: ', 'mods:1', 'pointer2', 'mods:2']), JSON.stringify(heard.editor));
check('a module that answers onKey with a number takes the keys it says (1) and leaves the others (0) to the browser: Tab and Escape are not swallowed',
  taken.pickyLeft && taken.pickyLeftUp && !taken.pickyTab && !taken.pickyEscape, JSON.stringify(taken));
check('a module that answers nothing still takes every key, Tab too, but not the keys of the browser: F11 and F5 and the volume key pass, a letter does not; it is told F2 all the same; a module that answers 1 for F5 takes it, one that answers 0 for F11 leaves it',
  taken.legacyTab && taken.legacyLetter && !taken.legacyF11 && !taken.legacyF5 && !taken.legacyVolume && taken.legacyF2Heard === 'F2' && taken.ownsF5 && !taken.pickyF11, JSON.stringify(taken));
check('an onWheel that answers 0 leaves the wheel to the page, one that answers nothing takes it', !taken.wheelLeft && taken.wheelTaken, JSON.stringify(taken));
check('onBlur is called each time the canvas loses the focus', same(taken.blurs, ['blur', 'blur']), JSON.stringify(taken.blurs));
check('no page errors', errors.length === 0, JSON.stringify(errors).slice(0, 300));

await browser.close();
server.close();
const failed = failures();
console.log(failed ? `\n${failed} check(s) failed` : '\nall key checks passed');
process.exit(failed ? 1 : 0);
