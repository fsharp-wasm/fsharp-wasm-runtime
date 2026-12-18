/// Browser.Audio — synthesised sound: a tone is a wave, a pitch that glides, a length and a loudness.  `runtime/audio.js` makes the context when the person first presses a key or the
/// pointer (a browser keeps a page silent until then), so a tone asked before that is dropped and nothing here has to be started.
module Browser.Audio

open Fable.Core

[<Import("tone", "runtime/audio.js")>]
let private jsTone (wave: int) (from: float) (to': float) (seconds: float) (gain: float) : unit = nativeOnly

[<Import("mute", "runtime/audio.js")>]
let private jsMute (on: bool) : unit = nativeOnly

[<Import("askedCount", "runtime/audio.js")>]
let private jsAsked () : int = nativeOnly

[<Import("soundedCount", "runtime/audio.js")>]
let private jsSounded () : int = nativeOnly

type Wave =
    | Sine
    | Triangle
    | Square
    | Saw

/// A sound: the pitch glides from `From` to `To` (Hz) over `Seconds`; `Gain` is the loudness at its peak (0 to 1; 0.07 is what a game's effect wants).
type Tone = { Wave: Wave; From: float; To: float; Seconds: float; Gain: float }

module Tone =
    /// A tone that holds its pitch.
    let steady (wave: Wave) (hz: float) (seconds: float) (gain: float) : Tone = { Wave = wave; From = hz; To = hz; Seconds = seconds; Gain = gain }
    /// A tone that glides.
    let glide (wave: Wave) (from: float) (to': float) (seconds: float) (gain: float) : Tone = { Wave = wave; From = from; To = to'; Seconds = seconds; Gain = gain }

let private index (w: Wave) : int =
    match w with
    | Sine -> 0
    | Triangle -> 1
    | Square -> 2
    | Saw -> 3

/// Sound a tone (dropped while the page is still silent, while muted, and when too many are sounding).
let play (t: Tone) : unit = jsTone (index t.Wave) t.From t.To t.Seconds t.Gain

/// Sound every tone of a list, in order: what a step of a game that returns its cues does with them.
let playAll (ts: Tone list) : unit = List.iter play ts

/// No sound from now on, or sound again.
let mute (on: bool) : unit = jsMute on

/// How many tones were asked for and how many sounded: what a page's tests compare with what the game meant to say.
let asked () : int = jsAsked ()
let sounded () : int = jsSounded ()
