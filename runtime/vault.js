/**
 * runtime/vault.js — a text under a passphrase, with the Web Crypto API.
 *
 * A sealed text is `v1.<salt>.<iv>.<cipher>` (base64): PBKDF2-SHA-256 with 600,000 rounds to an AES-256-GCM key, a new IV for every
 * sealing.  The key stays here, not extractable; a module holds only its number.  The API needs a secure context (https or localhost).
 *
 * Callbacks run after the work, outside its failure path, so a fault of the program is not reported as one of the vault.
 */
const ROUNDS = 600000;
const keys = new Map();
let last = 0;

const encode = (bytes) => {
    const parts = [];
    for (let at = 0; at < bytes.length; at += 0x8000) parts.push(String.fromCharCode.apply(null, bytes.subarray(at, at + 0x8000)));
    return btoa(parts.join(""));
};
const decode = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const utf8 = (text) => new TextEncoder().encode(text);
const random = (length) => crypto.getRandomValues(new Uint8Array(length));

const derive = async (passphrase, salt) =>
    crypto.subtle.deriveKey(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS },
        await crypto.subtle.importKey("raw", utf8(passphrase), "PBKDF2", false, ["deriveKey"]),
        { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);

const reason = (error) =>
    !globalThis.crypto?.subtle ? "encryption needs https or localhost"
        : error?.name === "OperationError" ? "wrong passphrase, or the sealed text is damaged"
        : String(error?.message ?? error);

/**
 * Open a sealed text; "" opens a new vault with an empty text.
 * @param {function} opened (key: int, text: string) => void
 * @param {function} failed (reason: string) => void
 */
export const open = (passphrase, sealed, opened, failed) => {
    (async () => {
        const [version, salt64, iv64, cipher64] = sealed === "" ? [] : sealed.split(".");
        if (sealed !== "" && (version !== "v1" || !cipher64)) throw new Error("not a sealed text");
        const salt = sealed === "" ? random(16) : decode(salt64);
        const key = await derive(passphrase, salt);
        const text = sealed === "" ? "" : new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(iv64) }, key, decode(cipher64)));
        keys.set(++last, { key, salt });
        return [last, text];
    })().then(([id, text]) => opened(id, text), (error) => failed(reason(error)));
};

/** @param {function} sealed (sealed: string) => void */
export const seal = (id, text, sealed, failed) => {
    (async () => {
        const held = keys.get(id);
        if (!held) throw new Error("the vault is locked");
        const iv = random(12);
        const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, held.key, utf8(text)));
        return ["v1", encode(held.salt), encode(iv), encode(cipher)].join(".");
    })().then(sealed, (error) => failed(reason(error)));
};

export const lock = (id) => { keys.delete(id); };
