/**
 * runtime/lock.js — a built application behind a login, on a host that only serves files.
 *
 * The module is encrypted with a random key (AES-256-GCM), and that key is stored once for every login, under a key made from the name
 * and the password (`vault.js`: PBKDF2-SHA-256, 600,000 rounds).  Without a login the host gives out ciphertext only: the access control
 * is the encryption, not a form in front of open files.  What it is not: a server.  Passwords can be tried offline against the file, a
 * login is taken away only by building again, and whoever has opened it keeps what they read.
 *
 * A locked build (`tools/lock.mjs`) holds `<module>.lock` in place of `<module>` and says so in the page; `boot` then asks for the login.
 */
import { keyOf, random } from "./vault.js";

const utf8 = new TextEncoder();
const gcm = (iv) => ({ name: "AES-GCM", iv });
const aes = (raw, use) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, [use]);
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (text) => Uint8Array.from(text.match(/../g), (pair) => parseInt(pair, 16));
// a name is not case sensitive; a password is taken as it is
const secretOf = (name, password) => `${name.trim().toLowerCase()}\n${password}`;

/**
 * Seal `bytes` for the logins: [length of the header, 4 bytes big-endian][header, JSON][ciphertext].
 * @param {Uint8Array} bytes
 * @param {{ name: string, password: string }[]} logins
 */
export async function lock(bytes, logins) {
    if (logins.length === 0) throw new Error("a lock needs at least one login");
    // one salt for all: opening derives one key and tries it on every entry
    const salt = random(16);
    const key = random(32);
    const iv = random(12);
    const body = new Uint8Array(await crypto.subtle.encrypt(gcm(iv), await aes(key, "encrypt"), bytes));
    const keys = await Promise.all(logins.map(async ({ name, password }) => {
        const own = random(12);
        const sealed = await crypto.subtle.encrypt(gcm(own), await keyOf(secretOf(name, password), salt), key);
        return { iv: hex(own), key: hex(new Uint8Array(sealed)) };
    }));
    const header = utf8.encode(JSON.stringify({ v: 1, salt: hex(salt), iv: hex(iv), keys }));
    const out = new Uint8Array(4 + header.length + body.length);
    new DataView(out.buffer).setUint32(0, header.length);
    out.set(header, 4);
    out.set(body, 4 + header.length);
    return out;
}

/** The bytes a lock holds, or null when this is none of its logins. */
export async function unlock(locked, name, password) {
    const length = new DataView(locked.buffer, locked.byteOffset).getUint32(0);
    const header = JSON.parse(new TextDecoder().decode(locked.subarray(4, 4 + length)));
    if (header.v !== 1) throw new Error("this lock is of another version");
    const own = await keyOf(secretOf(name, password), unhex(header.salt));
    for (const entry of header.keys) {
        const key = await crypto.subtle.decrypt(gcm(unhex(entry.iv)), own, unhex(entry.key)).catch(() => null);
        if (key) return new Uint8Array(await crypto.subtle.decrypt(gcm(unhex(header.iv)), await aes(key, "decrypt"), locked.subarray(4 + length)));
    }
    return null;
}

const FORM = `
<style>
.fw-login { position: fixed; inset: 0; z-index: 10; margin: auto; width: min(20rem, calc(100vw - 2rem)); height: fit-content; display: grid; gap: .75rem; }
.fw-login h1 { margin: 0 0 .5rem; font-size: 1.25rem; }
.fw-login label { display: grid; gap: .25rem; }
.fw-login input, .fw-login button { font: inherit; min-height: 2.75rem; padding: 0 .75rem; border-radius: .5rem; border: 1px solid var(--fw-control, #7c7e95); background: transparent; color: inherit; }
.fw-login button { border-color: transparent; background: var(--fw-primary, #6d28d9); color: var(--fw-on-primary, #fff); cursor: pointer; }
.fw-login button:disabled { opacity: .6; cursor: progress; }
.fw-login p { margin: 0; min-height: 1.25rem; }
</style>
<h1 id="fw-login-title"></h1>
<label>Name<input name="username" autocomplete="username" autocapitalize="none" required></label>
<label>Password<input name="password" type="password" autocomplete="current-password" required></label>
<button>Sign in</button>
<p role="alert"></p>`;

/**
 * Ask for the login until one opens the lock; resolves to the bytes.  `opened` is told the name and the password that did it, once: nothing here keeps them.
 */
export function login(locked, title = document.title, opened = () => {}) {
    const form = document.createElement("form");
    form.className = "fw-login";
    form.setAttribute("aria-labelledby", "fw-login-title");
    form.innerHTML = FORM;
    form.querySelector("h1").textContent = title;
    const [button, message] = [form.querySelector("button"), form.querySelector("[role=alert]")];
    document.body.append(form);
    form.elements.username.focus();
    return new Promise((resolve) => {
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            button.disabled = true;
            message.textContent = "";
            try {
                const [name, password] = [form.elements.username.value, form.elements.password.value];
                const bytes = await unlock(locked, name, password);
                if (bytes) { form.remove(); opened(name, password); return resolve(bytes); }
                message.textContent = "Name or password is wrong.";
                form.elements.password.select();
            } catch (error) {
                message.textContent = globalThis.crypto?.subtle ? error.message : "Signing in needs https or localhost.";
            }
            button.disabled = false;
        });
    });
}
