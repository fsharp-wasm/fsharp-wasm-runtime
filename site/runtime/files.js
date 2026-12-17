/**
 * runtime/files.js — hand a text to the person as a file, and take a file the person chooses.
 *
 * `download(fileName, mimeType, text)` saves `text` under `fileName`: a Blob, an object URL and a click on an anchor that is not in the page.
 * The browser asks or saves by its own rules; nothing is read back.
 *
 * `pick(accept, onFile)` opens the browser's file dialog and reads the chosen file as text.  It needs a user gesture, like `download`.
 */

/**
 * @param {string} fileName  the name the file is saved under
 * @param {string} mimeType  e.g. "text/html"; an empty one is "text/plain"
 * @param {string} text
 */
export const download = (fileName, mimeType, text) => {
    const url = URL.createObjectURL(new Blob([text], { type: mimeType || "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
    a.click();
    URL.revokeObjectURL(url);
};

/**
 * Ask the person for a file and read it as UTF-8 text.  Nothing is called when the dialog is cancelled.
 * @param {string} accept   what the dialog offers, e.g. ".json,application/json"; an empty one offers every file
 * @param {function} onFile (fileName: string, text: string) => void
 */
export const pick = (accept, onFile) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept });
    input.addEventListener("change", () => {
        const file = input.files && input.files[0];
        if (file) file.text().then((text) => onFile(file.name, text));
    });
    input.click();
};
