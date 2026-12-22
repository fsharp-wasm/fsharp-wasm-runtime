// Timers, the clock and `requestAnimationFrame` are functions of the host that the module names itself (runtime/global.js): setTimeout, setInterval, Date.now, performance.now and the rest of
// Browser.Timing.  What is left is the one function that is not a function of the host.

/** Minutes since midnight in the local time zone of the browser (a clock face needs the hour and the minute where the person is). */
export const localMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
