/// Browser.Files — hand a text to the person as a file (a download), and take a text file that the person chooses.
///
/// The browser saves or asks by its own rules, so a call needs a user gesture (a click handler) to be allowed to.
module Browser.Files

open Fable.Core

[<Import("download", "runtime/files.js")>]
let private jsDownload (fileName: string) (mimeType: string) (text: string) : unit = nativeOnly

/// Save `text` as a file called `fileName` (`mimeType`, e.g. "text/html"; "" is "text/plain").
let download (fileName: string) (mimeType: string) (text: string) : unit =
    jsDownload fileName mimeType text

[<Import("downloadBytes", "runtime/files.js")>]
let private jsDownloadBytes (fileName: string) (mimeType: string) (bytes: string) : unit = nativeOnly

/// `download` for a file that is not text (a workbook, a ZIP, an image).
let downloadBytes (fileName: string) (mimeType: string) (bytes: byte[]) : unit =
    jsDownloadBytes fileName mimeType (System.String(Array.map char bytes))

[<Import("pick", "runtime/files.js")>]
let private jsPick (accept: string) (onFile: string -> string -> unit) : unit = nativeOnly

/// Ask the person for a file with the browser's own dialog and read it as text: `onFile fileName text`.  `accept` is what the dialog offers
/// (".json,application/json"; "" offers every file).  Nothing is called when the dialog is cancelled.
let pick (accept: string) (onFile: string -> string -> unit) : unit =
    jsPick accept onFile

[<Import("pickBytes", "runtime/files.js")>]
let private jsPickBytes (accept: string) (onFile: string -> string -> unit) : unit = nativeOnly

/// `pick` for a file that is not text (a ZIP, a DOCX, an image): `onFile fileName bytes`.
let pickBytes (accept: string) (onFile: string -> byte[] -> unit) : unit =
    jsPickBytes accept (fun name text -> onFile name (Array.init text.Length (fun i -> byte text.[i])))

[<Import("pickWithin", "runtime/files.js")>]
let private jsPickWithin (accept: string) (most: int) (onFile: string -> string -> unit) : unit = nativeOnly

/// `pickBytes` for a place that takes only so much: a picture larger than `most` bytes is made smaller (as a JPEG, its name ending ".jpg") until it
/// fits, so that the photo of a paper can be filed.  Any other file comes as it is; whether it is too large is the caller's to say.
let pickWithin (accept: string) (most: int) (onFile: string -> byte[] -> unit) : unit =
    jsPickWithin accept most (fun name text -> onFile name (Array.init text.Length (fun i -> byte text.[i])))
