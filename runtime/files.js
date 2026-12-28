/**
 * runtime/files.js — hand a text to the person as a file, and take a file the person chooses.
 *
 * `download(fileName, mimeType, text)` (`downloadBytes` for bytes) saves `text` under `fileName`: a Blob, an object URL and a click on an anchor that is not in the page.
 * The browser asks or saves by its own rules; nothing is read back.
 *
 * `pick(accept, onFile)` opens the browser's file dialog and reads the chosen file as text, `pickBytes` as bytes, `pickWithin` as bytes with a picture made
 * to fit a size.  All need a user gesture, like `download`.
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

const bytesOf = (blob) =>
    blob.arrayBuffer().then((buffer) => {
        const bytes = new Uint8Array(buffer);
        const parts = [];
        // in pieces: a call takes only so many arguments
        for (let at = 0; at < bytes.length; at += 0x8000) parts.push(String.fromCharCode.apply(null, bytes.subarray(at, at + 0x8000)));
        return parts.join("");
    });

/**
 * The same, for a file that is not text: one character for each byte, its code the byte.
 * @param {string} accept
 * @param {function} onFile (fileName: string, bytes: string) => void
 */
export const pickBytes = (accept, onFile) => choose(accept, (file) => bytesOf(file).then((bytes) => onFile(file.name, bytes)));

// a picture drawn smaller and smaller until its JPEG has at most `most` bytes; the longer side starts at 2000 pixels, where print is still read
const shrink = async (file, most) => {
    const picture = await createImageBitmap(file);
    let scale = Math.min(1, 2000 / Math.max(picture.width, picture.height));
    for (;;) {
        const canvas = new OffscreenCanvas(Math.max(1, Math.round(picture.width * scale)), Math.max(1, Math.round(picture.height * scale)));
        const context = canvas.getContext("2d");
        // a JPEG has no transparency: what was clear is paper
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(picture, 0, 0, canvas.width, canvas.height);
        const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 });
        if (blob.size <= most || Math.max(canvas.width, canvas.height) <= 400) return blob;
        scale *= 0.8;
    }
};

/**
 * `pickBytes`, a picture larger than `most` bytes made to fit.  What is not a picture, or cannot be drawn, comes as it is.
 * @param {string} accept
 * @param {number} most
 * @param {function} onFile (fileName: string, bytes: string) => void
 */
export const pickWithin = (accept, most, onFile) =>
    choose(accept, async (file) => {
        const small = file.size > most && file.type.startsWith("image/") ? await shrink(file, most).catch(() => null) : null;
        onFile(small ? file.name.replace(/\.[^.]*$/, "") + ".jpg" : file.name, await bytesOf(small ?? file));
    });
