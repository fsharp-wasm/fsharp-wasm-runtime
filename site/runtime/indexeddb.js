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
