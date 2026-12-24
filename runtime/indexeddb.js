// IndexedDB is asynchronous, a WasmGC module cannot block on it: every operation takes the callback that continues
// the program (the F# side turns it into a message).

const store = (db, mode) => db.transaction("store", mode).objectStore("store");
const request = (req, ok) => { req.onsuccess = () => ok(req.result); req.onerror = () => console.error(req.error); };

export const openDb = (name, version, cb) => {
    const req = indexedDB.open(name, version || 1);
    req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("store")) req.result.createObjectStore("store");
    };
    request(req, cb);
};

export const put        = (db, key, value, cb) => request(store(db, "readwrite").put(value, key), () => cb());
export const getItem    = (db, key, cb)        => request(store(db, "readonly").get(key), (v) => cb(v ?? ""));
export const deleteItem = (db, key, cb)        => request(store(db, "readwrite").delete(key), () => cb());
export const getAllKeys = (db, cb)             => request(store(db, "readonly").getAllKeys(), (keys) => cb(keys.map(String)));

// The same operations with their failures as values (a store that never answers cannot be saved to): the database cannot be opened (a browser without one, a private mode, a blocked
// upgrade), a transaction aborts (the quota).  A write is done when its transaction completes, not when the request succeeds.  As in storage.js the callback runs outside the `try`.
const attempt = (fail, run) => {
    let done;
    try { done = run(); } catch (e) { done = () => fail(String(e)); }
    done();
};
const reason = (e) => String(e ?? "aborted");

export const tryOpen = (name, version, ok, fail) => attempt(fail, () => {
    const req = indexedDB.open(name, version || 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("store")) req.result.createObjectStore("store"); };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(reason(req.error));
    req.onblocked = () => fail("the database is blocked by another tab");
    return () => {};
});

const transaction = (db, mode, run, ok, fail) => attempt(fail, () => {
    const tx = db.transaction("store", mode);
    const result = run(tx.objectStore("store"));
    tx.oncomplete = () => ok(result);
    tx.onerror = tx.onabort = () => fail(reason(tx.error));
    return () => {};
});

export const tryPut = (db, key, value, ok, fail) => transaction(db, "readwrite", (s) => { s.put(value, key); }, () => ok(), fail);
export const tryDelete = (db, key, ok, fail) => transaction(db, "readwrite", (s) => { s.delete(key); }, () => ok(), fail);
export const tryGet = (db, key, found, missing, fail) => {
    let req;
    transaction(db, "readonly", (s) => { req = s.get(key); }, () => (req.result === undefined ? missing() : found(req.result)), fail);
};
export const tryKeys = (db, ok, fail) => {
    let req;
    transaction(db, "readonly", (s) => { req = s.getAllKeys(); }, () => ok(req.result.map(String)), fail);
};
