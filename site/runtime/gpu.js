// gpu.js — WebGPU for F# programs, directly: adapter and device, shaders, buffers, pipelines, passes, readback.
//
// A module cannot wait for a promise, so everything asynchronous (adapter, device, readback, error scopes) ends in a callback.
// Every object (adapter, device, shader, buffer, pipeline, bind group, encoder, pass) is the host's own, held by the module as it is (`JsObj`, an externref):
// what a module lets go of is collected, so only the GPU's own memory is given back by hand (`destroyBuffer`, `destroyTexture`).
//
// Structured arguments cross as text, like the other glue modules (a vertex layout, a list of numbers); the entries of a bind group are put together one at a time (`bindEntries`, `addBindEntry`);
// bulk data can bypass the text through the module's own linear memory (`writeFromMemory`, `readToMemory`, Browser.WasmMemory).
import { memoryBuffer } from "./memory.js";

export const isGpuAvailable = () => !!navigator.gpu;
export const getPreferredFormat = () => (navigator.gpu ? navigator.gpu.getPreferredCanvasFormat() : "");

// ── adapter, device, canvas ──────────────────────────────────────────────────────────────────────────────────────────

const lostWatchers = new WeakSet();

/** `cb` gets the adapter, null when there is none (no WebGPU, or the browser has no suitable adapter). */
export const requestAdapter = (cb) => {
    if (!navigator.gpu) return cb(null);
    navigator.gpu.requestAdapter().then((a) => cb(a ?? null), () => cb(null));
};

/** `cb` gets the device, null when it could not be had. A validation error nobody asked for goes to the console. */
export const requestDevice = (adapter, cb) => {
    if (!adapter) return cb(null);
    adapter.requestDevice().then((d) => {
        d.addEventListener("uncapturederror", (e) => console.error("[gpu]", e.error.message));
        d.lost.then((info) => { if (!lostWatchers.has(d)) console.warn("[gpu] device lost:", info.reason, info.message); });
        cb(d);
    }, () => cb(null));
};

/** `cb` gets "reason: message" when the device is lost (a driver reset, a GPU process that died, `destroy`); the console is told only if nobody asked. */
export const onLost = (device, cb) => {
    lostWatchers.add(device);
    device.lost.then((info) => cb(info.reason + ": " + info.message));
};

export const configureContext = (canvas, device, format) => {
    if (!canvas || !device) return null;
    const ctx = canvas.getContext("webgpu");
    ctx.configure({ device, format: format || navigator.gpu.getPreferredCanvasFormat() });
    return ctx;
};

// ── shaders ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export const createShaderModule = (device, code) => (device.createShaderModule({ code }));

/** The compiler's messages for the shader as "error 3:5 message" lines, "" when it is clean (or only has info). */
export const shaderErrors = (shader, cb) => {
    shader.getCompilationInfo().then(
        (info) => cb(info.messages.filter((m) => m.type === "error").map((m) => `error ${m.lineNum}:${m.linePos} ${m.message}`).join("\n")),
        (e) => cb(String(e)));
};

// ── buffers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export const createBuffer = (device, size, usage) => (device.createBuffer({ size, usage }));
export const destroyBuffer = (b) => { b?.destroy(); };

const numbers = (csv, Type) => new Type(csv === "" ? [] : csv.split(",").map(Number));

export const writeFloats = (device, buf, byteOffset, csv) => device.queue.writeBuffer(buf, byteOffset, numbers(csv, Float32Array));
export const writeUints  = (device, buf, byteOffset, csv) => device.queue.writeBuffer(buf, byteOffset, numbers(csv, Uint32Array));

/** `byteLength` bytes of the module's linear memory, from `memOffset`, into the buffer (the copy is made now, the memory may change after). */
export const writeFromMemory = (device, buf, byteOffset, memOffset, byteLength) =>
    device.queue.writeBuffer(buf, byteOffset, new Uint8Array(memoryBuffer(), memOffset, byteLength));

/**
 * Lets `copy(encoder, staging)` fill a staging buffer of `byteSize` bytes on the GPU, waits for it and gives the bytes to `then`
 * (null when it failed); the staging buffer is gone again afterwards.
 */
const readStaging = (device, byteSize, copy, then) => {
    const staging = device.createBuffer({ size: byteSize, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const encoder = device.createCommandEncoder();
    copy(encoder, staging);
    device.queue.submit([encoder.finish()]);
    staging.mapAsync(GPUMapMode.READ).then(() => {
        const bytes = new Uint8Array(staging.getMappedRange().slice(0));
        staging.destroy();
        then(bytes);
    }, (e) => {
        console.error("[gpu] readback failed:", e.message);
        staging.destroy();
        then(null);
    });
};

/** `byteSize` bytes of the buffer (it needs COPY_SRC). */
const readBack = (device, buf, byteSize, then) =>
    readStaging(device, byteSize, (encoder, staging) => encoder.copyBufferToBuffer(buf, 0, staging, 0, byteSize), then);

/** The buffer read as float32 and given to `cb` as "1,2.5,…"; "" when it failed. */
export const readFloats = (device, buf, byteSize, cb) =>
    readBack(device, buf, byteSize, (bytes) => cb(bytes ? Array.from(new Float32Array(bytes.buffer)).join(",") : ""));

/** The buffer's bytes are written into the module's linear memory at `memOffset`; `cb` gets 1 when that worked, 0 when it failed. */
export const readToMemory = (device, buf, byteSize, memOffset, cb) =>
    readBack(device, buf, byteSize, (bytes) => {
        if (bytes) new Uint8Array(memoryBuffer(), memOffset, byteSize).set(bytes);
        cb(bytes ? 1 : 0);
    });

// ── textures ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export const createTexture = (device, width, height, format, usage) =>
    (device.createTexture({ size: [width, height], format, usage }));
export const destroyTexture = (t) => { t?.destroy(); };

/**
 * A rectangle of the texture (8 bits per channel, 4 channels: rgba8unorm, bgra8unorm; it needs COPY_SRC) as "r,g,b,a,r,g,b,a,…"
 * in the texture's own channel order, row by row from the top; "" when it failed. The GPU wants rows of a multiple of 256 bytes;
 * they are packed here.
 */
export const readPixels = (device, texture, x, y, width, height, cb) => {
    const row = Math.ceil((width * 4) / 256) * 256;
    readStaging(device, row * height, (encoder, staging) =>
        encoder.copyTextureToBuffer({ texture: texture, origin: [x, y] }, { buffer: staging, bytesPerRow: row }, [width, height]),
        (bytes) => {
            if (!bytes) return cb("");
            const out = new Array(width * height * 4);
            for (let r = 0; r < height; r++) for (let i = 0; i < width * 4; i++) out[r * width * 4 + i] = bytes[r * row + i];
            cb(out.join(","));
        });
};

// ── pipelines ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** "stride:step|location:format:offset,…;stride:step|…", one group per vertex buffer; "" is a pipeline without vertex buffers. */
const vertexBuffers = (text) =>
    text === ""
        ? []
        : text.split(";").map((buffer) => {
              const [head, attributes] = buffer.split("|");
              const [stride, step] = head.split(":");
              return {
                  arrayStride: Number(stride),
                  stepMode: step,
                  attributes: attributes.split(",").map((a) => {
                      const [location, format, offset] = a.split(":");
                      return { shaderLocation: Number(location), format, offset: Number(offset) };
                  }),
              };
          });

const alphaBlend = {
    color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha", operation: "add" },
    alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" },
};

export const createRenderPipeline = (device, shader, vertexEntry, fragmentEntry, format, topology, layouts, blend) => {
    const module = shader;
    return (device.createRenderPipeline({
        layout: "auto",
        vertex: { module, entryPoint: vertexEntry, buffers: vertexBuffers(layouts) },
        fragment: { module, entryPoint: fragmentEntry, targets: [blend ? { format, blend: alphaBlend } : { format }] },
        primitive: { topology },
    }));
};

export const createComputePipeline = (device, shader, entry) =>
    (device.createComputePipeline({ layout: "auto", compute: { module: shader, entryPoint: entry } }));

/** The entries of a bind group are objects of the host (the buffers), so they are put together one at a time: `bindEntries`, `addBindEntry` for each, then `createBindGroup`. */
export const bindEntries = () => [];
/** A size of 0 is the rest of the buffer from `offset`. */
export const addBindEntry = (entries, binding, buffer, offset, size) => { entries.push({ binding, resource: { buffer, offset, ...(size > 0 ? { size } : {}) } }); };
/** The layout is the pipeline's own (`layout: "auto"`). */
export const createBindGroup = (device, pipeline, group, entries) =>
    device.createBindGroup({ layout: pipeline.getBindGroupLayout(group), entries });

// ── commands ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export const createEncoder = (device) => (device.createCommandEncoder());

/** Finishes the encoder and hands it to the queue. */
export const submit = (device, encoder) => { device.queue.submit([encoder.finish()]); };

export const copyBuffer = (encoder, src, srcOffset, dst, dstOffset, size) =>
    encoder.copyBufferToBuffer(src, srcOffset, dst, dstOffset, size);

/** A pass that clears the canvas to (r, g, b, a) and draws into it; the view of the frame is taken here. */
export const beginRenderPass = (encoder, context, r, g, b, a) =>
    (encoder.beginRenderPass({
        colorAttachments: [{ view: context.getCurrentTexture().createView(), clearValue: { r, g, b, a }, loadOp: "clear", storeOp: "store" }],
    }));

/** The same, into a texture (it needs RENDER_ATTACHMENT): nothing is presented, so this works where no canvas does, and the result can be read back. */
export const beginTexturePass = (encoder, texture, r, g, b, a) =>
    (encoder.beginRenderPass({
        colorAttachments: [{ view: texture.createView(), clearValue: { r, g, b, a }, loadOp: "clear", storeOp: "store" }],
    }));

export const beginComputePass = (encoder) => (encoder.beginComputePass());

// the same calls for both kinds of pass
export const passSetPipeline  = (pass, pipeline)         => pass.setPipeline(pipeline);
export const passSetBindGroup = (pass, index, bindGroup) => pass.setBindGroup(index, bindGroup);
export const passEnd          = (pass)                       => { pass.end(); };

export const renderSetVertexBuffer = (pass, slot, buf)   => pass.setVertexBuffer(slot, buf);
export const renderSetIndexBuffer  = (pass, buf, format) => pass.setIndexBuffer(buf, format);
export const renderDraw            = (pass, vertices, instances) => pass.draw(vertices, instances);
export const renderDrawIndexed     = (pass, indices, instances)  => pass.drawIndexed(indices, instances);
export const renderSetViewport     = (pass, x, y, w, h)    => pass.setViewport(x, y, w, h, 0, 1);
export const renderSetScissor      = (pass, x, y, w, h)    => pass.setScissorRect(x, y, w, h);

export const computeDispatch = (pass, x, y, z) => pass.dispatchWorkgroups(x, y, z);

// ── errors ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Errors of validation between `pushErrorScope` and `popErrorScope` are not reported to the console but given to `cb` ("" when there was none). */
export const pushErrorScope = (device) => device.pushErrorScope("validation");
export const popErrorScope  = (device, cb) => {
    device.popErrorScope().then((e) => cb(e ? e.message : ""), (e) => cb(String(e)));
};
