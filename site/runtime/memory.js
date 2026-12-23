// memory.js — the module's own linear memory (the `wasm:memory` imports of Browser.WasmMemory), for glue that moves bulk data (a vertex buffer, a pixel block) without text in between.
// `boot` sets the instance once it exists; the buffer is asked for at each use because growing the memory replaces it.
let instance;
export const setInstance  = (i) => { instance = i; };
export const memoryBuffer = ()  => {
    const memory = instance && instance.exports.memory;
    if (!memory) throw new Error("this module has no linear memory: use Browser.WasmMemory (a `wasm:memory` import) to give it one");
    return memory.buffer;
};
