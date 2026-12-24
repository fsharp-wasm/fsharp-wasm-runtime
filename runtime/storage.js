// localStorage with its failures as values.  The page may be refused the storage (a sandboxed frame, a policy, a browser that has none) and the quota can be spent; an exception of
// the host cannot be caught by a WebAssembly module, so each call here answers through one of its callbacks, and the callback runs outside the `try`, so that a fault of the program
// is not mistaken for one of the storage.
const attempt = (fail, run) => {
    let done;
    try { done = run(); } catch (e) { done = () => fail(String(e)); }
    done();
};

export const tryGet = (key, found, missing, fail) => attempt(fail, () => {
    const value = localStorage.getItem(key);
    return value === null ? missing : () => found(value);
});

export const trySet = (key, value, ok, fail) => attempt(fail, () => { localStorage.setItem(key, value); return ok; });

export const tryRemove = (key, ok, fail) => attempt(fail, () => { localStorage.removeItem(key); return ok; });

export const tryKeys = (ok, fail) => attempt(fail, () => {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    return () => ok(keys);
});
