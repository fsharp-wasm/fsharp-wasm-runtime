// The Canvas 2D context is a value of the host that the program holds (`JsObj`): its methods and properties are named by Browser.Canvas itself (runtime/global.js).  What is left is the one thing
// a program cannot build, an array of the host.

/** Sets the dash pattern: `pattern` is the lengths as text, "5,3"; "" is a solid line. */
export const setLineDash = (ctx, pattern) => { if (ctx) ctx.setLineDash(pattern === "" ? [] : pattern.split(",").map(Number)); };
