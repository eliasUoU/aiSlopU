# Voices: tools, licences, credits

**The voices are machine generated.** Every clip in this folder is synthetic: a text-to-speech program speaks the line, and `dev/voices-build.py` then acts it (melody, breaking voice, tremor, sobs, gasps, roughness, drawn-out vowels, vocal effort) and puts it inside a hull. The screams, coughs and groans are built from single vowels of the same synthetic voices. Nobody spoke, screamed or was recorded for the game, and no voice was cloned from a recording by us; only the voices supplied with the models and our own blends of them are used.

What has been checked by machine: a speech recogniser that was told the language writes down the intended words, or nearly (`LINES.md`), and `dev/voices-test.mjs` measures level, length, loudness against the battle, and how unlike the armies are. What has **not** been checked: no person has listened to the clips, and no native speaker has judged pronunciation, tone, or whether they move anyone. "Arousal" in `LINES.md` is a sum of measurements, not a verdict.

| Used for | Model | Licence | Release file |
|---|---|---|---|
| German, Russian (`trench`, `rime`) | Supertonic 3, (c) 2026 Supertone Inc.; preset voices, one own blend | sample code MIT; model BigScience Open RAIL-M (18 August 2022) | `sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2` |
| Japanese, Italian, Latin (`tide`, `dune`, `pyre`) | Kokoro-82M v1.0 by hexgrad; preset voices and own blends | Apache 2.0 (weights) | `kokoro-multi-lang-v1_0.tar.bz2` |

Both come from the k2-fsa/sherpa-onnx releases on GitHub, tag `tts-models` (sherpa-onnx: Apache 2.0). Choosing and checking takes: Whisper turbo (MIT). Pitch and colour: WORLD / pyworld (BSD / MIT). Neither model nor tool is shipped with the game, only the clips.

## Licences as read on huggingface.co, 23 December 2026

- **Supertonic 3** (`Supertone/supertonic-3`, `LICENSE` and model card). Clause 6: the licensor claims no rights in the output; whoever generates it answers for it, and no use of it may break the licence. Attachment A lists forbidden uses. The one that matters here is (e): generated content must not be passed on without saying clearly that it is machine generated. **So the note at the top of this file has to stay with the game, and the game or its page should say that the crew voices are synthetic.** Also forbidden, and not done here: impersonating people, defaming, discriminating, harming.
- **Kokoro-82M** (`hexgrad/Kokoro-82M`, model card and `VOICES.md`): Apache 2.0. According to the card it was trained only on permissive or non-copyrighted audio, including synthetic speech.
- **Attribution**: Kokoro names CC BY recordings in its training data. The Japanese voice `jm_kumo` used here goes back to *Kumo no ito* (`tnc__kumonoito`) from the **Koniwa** corpus, https://github.com/koniwa/koniwa, CC BY 3.0. (The other one, SIWIS, belongs to the French voice, which is not used.)

## Considered and left out

- Chatterbox Multilingual (Resemble AI, MIT), a model with an emotion control: the model card was read, but the download host of its weights could not be reached from the build machine.
- Piper voices: most were fine-tuned from a voice whose training recordings are, as far as we know, limited to research.
