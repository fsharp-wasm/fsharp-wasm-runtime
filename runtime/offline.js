/**
 * runtime/offline.js — an application that keeps working without a network: a service worker that holds its files (runtime/sw.js, written
 * with the list of files by tools/pwa.mjs), and the network's coming and going.
 */

/** @param {function} changed (online: string) => void — "online" or "offline", now and on every change */
export const watch = (changed) => {
    const report = () => changed(navigator.onLine ? "online" : "offline");
    addEventListener("online", report);
    addEventListener("offline", report);
    report();
};

/**
 * Register the worker.
 * @param {string} url  the worker, beside the page: its scope is its folder
 * @param {function} state (state: string) => void — "ready" (the files are held), "update" (a newer build waits), "unsupported", "failed"
 */
export const install = (url, state) => {
    if (!("serviceWorker" in navigator)) return state("unsupported");
    navigator.serviceWorker.register(url).then((registration) => {
        const track = (worker) => worker?.addEventListener("statechange", () => {
            if (worker.state === "installed") state(navigator.serviceWorker.controller ? "update" : "ready");
            if (worker.state === "redundant" && !registration.active) state("failed");
        });
        if (registration.waiting) state("update");
        else if (registration.active) state("ready");
        track(registration.installing);
        registration.addEventListener("updatefound", () => track(registration.installing));
    }, () => state("failed"));
};

/** Let the waiting build take over, then load it. */
export const update = () => {
    navigator.serviceWorker?.getRegistration().then((registration) => {
        if (!registration?.waiting) return;
        navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
        registration.waiting.postMessage("skipWaiting");
    });
};
