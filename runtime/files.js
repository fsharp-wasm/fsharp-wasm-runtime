/**
 * runtime/files.js — hand a text to the person as a file, and take a file the person chooses.
 *
 * `download(fileName, mimeType, text)` (`downloadBytes` for bytes) saves `text` under `fileName`: a Blob, an object URL and a click on an anchor that is not in the page.
 * The browser asks or saves by its own rules; nothing is read back.
 *
 * `pick(accept, onFile)` opens the browser's file dialog and reads the chosen file as text, `pickBytes` as bytes.  Both need a user gesture, like `download`.
 */

/**
 * @param {string} fileName  the name the file is saved under
 * @param {string} mimeType  e.g. "text/html"; an empty one is "text/plain"
 * @param {string} text
 */
export const download = (fileName, mimeType, text) => save(fileName, new Blob([text], { type: mimeType || "text/plain" }));

/**
 * The same, for a file that is not text: `bytes` has one character for each byte, its code the byte.
 * @param {string} fileName
 * @param {string} mimeType
 * @param {string} bytes
 */
export const downloadBytes = (fileName, mimeType, bytes) =>
    save(fileName, new Blob([Uint8Array.from(bytes, (c) => c.charCodeAt(0))], { type: mimeType || "application/octet-stream" }));

const save = (fileName, blob) => {
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: fileName }).click();
    URL.revokeObjectURL(url);
};

const choose = (accept, onChosen) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept });
    input.addEventListener("change", () => {
        const file = input.files && input.files[0];
        if (file) onChosen(file);
    });
    input.click();
};

/**
 * Ask the person for a file and read it as UTF-8 text.  Nothing is called when the dialog is cancelled.
 * @param {string} accept   what the dialog offers, e.g. ".json,application/json"; an empty one offers every file
 * @param {function} onFile (fileName: string, text: string) => void
 */
export const pick = (accept, onFile) => choose(accept, (file) => file.text().then((text) => onFile(file.name, text)));

/**
 * The same, for a file that is not text: one character for each byte, its code the byte.
 * @param {string} accept
 * @param {function} onFile (fileName: string, bytes: string) => void
 */
export const pickBytes = (accept, onFile) =>
    choose(accept, (file) =>
        file.arrayBuffer().then((buffer) => {
            const bytes = new Uint8Array(buffer);
            const parts = [];
            // in pieces: a call takes only so many arguments
            for (let at = 0; at < bytes.length; at += 0x8000) parts.push(String.fromCharCode.apply(null, bytes.subarray(at, at + 0x8000)));
            onFile(file.name, parts.join(""));
        }));
