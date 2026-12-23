# Voices: tools, licences, credits

**The voices are machine generated.** Every line in this folder is synthetic speech from a text-to-speech program, made offline by `dev/voices-build.py` and then processed (pitch, melody, size of the head, tempo, colour, a small room, drive; for the Pyre Guard several copies at different pitches). Nobody spoke these lines for the game; no actor and no real event was recorded.

What has been checked by machine: a speech recogniser that was told the language writes down the intended words (`LINES.md`), and `dev/voices-test.mjs` measures level, loudness against the battle, and how unlike the armies are. What has **not** been checked: no person has listened to the clips, and no native speaker has judged pronunciation or tone. The recogniser misreads several Latin lines and "Горим!".

| Used for | Model | Licence | Release file |
|---|---|---|---|
| German, Russian (`trench`, `rime`) | Supertonic 3, (c) 2026 Supertone Inc. | code MIT, model OpenRAIL-M | `sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2` |
| Japanese, Italian, Latin (`tide`, `dune`, `pyre`) | Kokoro-82M v1.0 by hexgrad; own blends of its voices | Apache 2.0 (code and weights) | `kokoro-multi-lang-v1_0.tar.bz2` |

Both come from the k2-fsa/sherpa-onnx releases on GitHub, tag `tts-models` (sherpa-onnx: Apache 2.0). Choosing and checking takes: Whisper turbo (MIT). Pitch: WORLD / pyworld (BSD / MIT). Neither model nor tool is shipped with the game, only the clips.

Credit for the Japanese voice `jm_kumo`: Kokoro lists its source recordings as CC BY, from the Koniwa corpus, https://github.com/koniwa/koniwa (from memory: see below).

## Please check once

- OpenRAIL-M normally claims no rights in the output and allows commercial use, but carries a list of forbidden uses. Supertonic's own licence text is on huggingface.co/Supertone/supertonic-3, which could not be opened from the build machine, so it has **not** been read.
- The Koniwa credit was written from memory; Kokoro's `VOICES.md` (huggingface.co/hexgrad/Kokoro-82M) could not be opened either.
- Piper voices were considered and left out: most were fine-tuned from a voice whose training recordings are, as far as we know, limited to research.
