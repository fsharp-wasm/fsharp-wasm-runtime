/**
 * runtime/vault.js — a text under a passphrase, with the Web Crypto API.
 *
 * A sealed text is `v1.<salt>.<iv>.<cipher>` (base64): PBKDF2-SHA-256 with 600,000 rounds to an AES-256-GCM key, a new IV for every
 * sealing.  The key stays here, not extractable; a module holds only its number.  The API needs a secure context (https or localhost).
 *
 * A key that several people use is not a passphrase but 256 random bits (`random`), adopted as it is (its sealed texts have no salt),
 * and handed to each of them sealed under their own passphrase.  `derive` makes from a passphrase the proof a server can check without
 * learning the passphrase or any key.
 *
 * `sealNamed` and `openNamed` are the format of FSharp.Wasm.Secrets (fsharp-wasm-core docs/sealing.md), which .NET and the module hosts read too:
 * `s1.<key id>.<iv>.<cipher>` (base64url), bound to a name.  The key id is the salt of a passphrase key, "adopted" for one without.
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
/** `length` random bytes. */
export const random = (length) => crypto.getRandomValues(new Uint8Array(length));

const AES = { name: "AES-GCM", length: 256 };
const USES = ["encrypt", "decrypt"];
const stretching = (salt) => ({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS });
const material = (passphrase, use) => crypto.subtle.importKey("raw", utf8(passphrase), "PBKDF2", false, [use]);
/** The AES-256-GCM key of a passphrase and a salt, not extractable. */
export const keyOf = async (passphrase, salt) =>
    crypto.subtle.deriveKey(stretching(salt), await material(passphrase, "deriveKey"), AES, false, USES);
const hold = (key, salt) => {
    keys.set(++last, { key, salt });
    return last;
};

const reason = (error) =>
    !globalThis.crypto?.subtle ? "encryption needs https or localhost"
        : error?.name === "OperationError" ? "wrong passphrase, or the sealed text is damaged"
        : String(error?.message ?? error);

const parts = (sealed) => {
    const [version, salt, iv, cipher] = sealed.split(".");
    if (version !== "v1" || !cipher) throw new Error("not a sealed text");
    return { salt, iv, cipher };
};
const decrypt = async (key, { iv, cipher }) =>
    new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(iv) }, key, decode(cipher)));

/**
 * Open a sealed text; "" opens a new vault with an empty text.
 * @param {function} opened (key: int, text: string) => void
 * @param {function} failed (reason: string) => void
 */
export const open = (passphrase, sealed, opened, failed) => {
    (async () => {
        const held = sealed === "" ? null : parts(sealed);
        const salt = held ? decode(held.salt) : random(16);
        const key = await keyOf(passphrase, salt);
        const text = held ? await decrypt(key, held) : "";
        return [hold(key, salt), text];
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

/**
 * Open a further text of the open vault: sealed with its key, so no passphrase is derived again.
 * @param {function} opened (text: string) => void
 */
export const unseal = (id, sealed, opened, failed) => {
    (async () => {
        const held = keys.get(id);
        if (!held) throw new Error("the vault is locked");
        const text = parts(sealed);
        if (text.salt !== encode(held.salt)) throw new Error("sealed by another vault");
        return decrypt(held.key, text);
    })().then(opened, (error) => failed(reason(error)));
};

export const lock = (id) => { keys.delete(id); };

const toUrl = (bytes) => encode(bytes).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const fromUrl = (text) => decode(text.replaceAll("-", "+").replaceAll("_", "/"));
const NAMED = /^s1\.([A-Za-z0-9_-]{1,32})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{22,})$/;
// what cannot be written as UTF-8 is refused, never replaced
const textBytes = (text) => {
    if (!text.isWellFormed()) throw new Error("the secret is not text");
    return utf8(text);
};
const bound = (keyId, name, iv) => ({ name: "AES-GCM", iv, additionalData: textBytes(`fw-secret/1\n${keyId}\n${name}`) });
const heldKey = (id) => {
    const held = keys.get(id);
    if (!held) throw new Error("the vault is locked");
    return held;
};

/** @param {function} sealed (sealed: string) => void */
export const sealNamed = (id, name, text, sealed, failed) => {
    (async () => {
        const held = heldKey(id);
        const keyId = held.salt.length ? toUrl(held.salt) : "adopted";
        const iv = random(12);
        const cipher = await crypto.subtle.encrypt(bound(keyId, name, iv), held.key, textBytes(text));
        return `s1.${keyId}.${toUrl(iv)}.${toUrl(new Uint8Array(cipher))}`;
    })().then(sealed, (error) => failed(reason(error)));
};

/**
 * Open what was sealed under the same name and key; an adopted key opens whatever its bytes sealed, under any key id.
 * @param {function} opened (text: string) => void
 */
export const openNamed = (id, name, sealed, opened, failed) => {
    (async () => {
        const held = heldKey(id);
        const [, keyId, iv, cipher] = NAMED.exec(sealed) ?? [];
        if (keyId && held.salt.length && keyId !== toUrl(held.salt)) throw new Error("sealed by another vault");
        try {
            const plain = await crypto.subtle.decrypt(bound(keyId, name, fromUrl(iv)), held.key, fromUrl(cipher));
            return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(plain);
        } catch {
            throw new Error("the secret does not open");
        }
    })().then(opened, (error) => failed(reason(error)));
};

/** @returns {string} `length` random bytes in base64 */
export const random64 = (length) => encode(random(length));

/**
 * The key of 256 random bits given in base64 (`random64(32)`).
 * @param {function} opened (key: int) => void
 */
export const adopt = (secret, opened, failed) => {
    (async () => {
        const bytes = decode(secret);
        if (bytes.length !== 32) throw new Error("not a key");
        return hold(await crypto.subtle.importKey("raw", bytes, AES, false, USES), new Uint8Array(0));
    })().then(opened, (error) => failed(reason(error)));
};

/**
 * 256 bits from a passphrase and a salt that names what they are for, in base64: the same for the same two, and no key of this vault.
 * @param {function} derived (bits: string) => void
 */
export const derive = (passphrase, salt, derived, failed) => {
    (async () => encode(new Uint8Array(await crypto.subtle.deriveBits(stretching(utf8(salt)), await material(passphrase, "deriveBits"), 256))))()
        .then(derived, (error) => failed(reason(error)));
};
