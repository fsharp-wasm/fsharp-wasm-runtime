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

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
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
check('a module that answers nothing still takes every key, Tab too', taken.legacyTab, JSON.stringify(taken));
check('an onWheel that answers 0 leaves the wheel to the page, one that answers nothing takes it', !taken.wheelLeft && taken.wheelTaken, JSON.stringify(taken));
check('onBlur is called each time the canvas loses the focus', same(taken.blurs, ['blur', 'blur']), JSON.stringify(taken.blurs));
check('no page errors', errors.length === 0, JSON.stringify(errors).slice(0, 300));

await browser.close();
server.close();
const failed = failures();
console.log(failed ? `\n${failed} check(s) failed` : '\nall key checks passed');
process.exit(failed ? 1 : 0);
