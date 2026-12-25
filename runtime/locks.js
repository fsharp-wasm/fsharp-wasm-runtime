/**
 * The Web Locks API for a module: a lock lasts as long as a promise, and a module cannot make one.
 *
 * `hold(name, held)` asks for the exclusive lock `name` of this origin and calls `held` once it has it: at once, or when the page that holds it is closed.  The lock is then this page's until it is
 * closed.  A host without the API (an insecure origin, an old engine) has nothing to share the lock with that it could know of: `held` is called.
 */
export const hold = (name, held) => {
    if (!globalThis.navigator?.locks) return held();
    navigator.locks.request(name, () => new Promise(() => held()));
};
