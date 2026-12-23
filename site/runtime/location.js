/**
 * runtime/location.js — Browser location and history API.
 *
 * What is left of it after global.js: the history calls that pass `null` as the state, the popstate listener and the query parameter.  Reading the URL, `location.href = …`, `history.back`,
 * `history.forward` and `location.reload` are functions and properties of the host that Browser.Location names itself.
 */

/**
 * Push a new entry onto the browser history stack without a page reload.
 * @param {string} path - The new path/URL to push
 * @param {string} title - Page title (most browsers ignore this)
 */
export const pushState = (path, title) => {
    window.history.pushState(null, title, path);
};

/**
 * Replace the current history entry without adding a new one.
 * @param {string} path
 * @param {string} title
 */
export const replaceState = (path, title) => {
    window.history.replaceState(null, title, path);
};

/**
 * Listen for popstate events (back/forward navigation).
 * The callback receives the new pathname as a string.
 * @param {function} cb - (pathname: string) => void
 */
export const onPopState = (cb) => {
    window.addEventListener("popstate", () => cb(window.location.pathname));
};

/**
 * Parse a query-string value by key.
 * Returns an empty string if the key is not present.
 * @param {string} key
 * @returns {string}
 */
export const getQueryParam = (key) => {
    const params = new URLSearchParams(window.location.search);
    return params.get(key) ?? "";
};
