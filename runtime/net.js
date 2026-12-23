/**
 * One HTTP request.  A module cannot wait for a promise, so the answer comes to the callback: `cb(status, body)`, the body as text.
 * The status is 0 when no answer arrived at all (the network failed, the host is unknown, CORS refused), so that a failure is a
 * value the program can match on, not an exception it cannot catch.  `headers` are lines of `name: value`; a GET or HEAD has no body.
 */
export const request = (method, url, body, headers, cb) => {
    const init = { method, headers: Object.fromEntries(headers.split("\n").filter(Boolean).map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })) };
    if (body !== "" && method !== "GET" && method !== "HEAD") init.body = body;
    (async () => {
        let answer = [0, ""];
        try { const res = await fetch(url, init); answer = [res.status, await res.text()]; } catch { /* answer stays [0, ""] */ }
        cb(...answer);
    })();
};

const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

export const fetchText = (url, cb) => request("GET", url, "", "", (_, text) => cb(text));

/** The parsed body, the JS value itself (null when it is not JSON). */
export const fetchJson = (url, cb) => request("GET", url, "", "", (_, text) => cb(parse(text)));

/** `body` is JSON text already; the answer is parsed as in fetchJson. */
export const postJson = (url, body, cb) => request("POST", url, body, "content-type: application/json", (_, text) => cb(parse(text)));

/**
 * A WebSocket is the host's own object (`new:WebSocket`, `.set:onmessage`, `.close` of the module "global"); what is more than a call is that a send before the
 * connection is open (or after it closed) throws in the host, and a module has no way to catch it: it is dropped, as a message to a closed socket is.
 */
export const wsSend = (ws, msg) => { if (ws?.readyState === WebSocket.OPEN) ws.send(msg); };
