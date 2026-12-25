# Voices: tools, licences, credits

**The voices are machine generated.** Every clip in this folder is synthetic: the speech model Chatterbox shouts, sobs and gasps the line, and `dev/voices-build.py` picks the takes and puts them, lightly, inside a hull. Nobody spoke, screamed or was recorded for the game, and **no real person's voice was cloned**: the reference voices that Chatterbox was given are themselves synthetic (blends of preset voices of Supertonic 3, moved in pitch and size of head until three different persons per army came out, then made to shout by Chatterbox itself; where one would not shout, he was replaced by the loudest of the three with another pitch and head).

What has been checked by machine: a speech recogniser that was told the language writes down the intended words, or nearly (`LINES.md`), and `dev/voices-test.mjs` measures level, length, loudness against the battle, and how unlike the armies are. What has **not** been checked: no person has listened to the clips, and no native speaker has judged pronunciation, tone, or whether they move anyone. "Arousal" in `LINES.md` is a sum of measurements, not a verdict. Italian is one of the languages its card lists; those lines replaced earlier Latin ones on 25 December 2026. Arabic is one of the languages its card lists; the Salt Column's lines are written in plain Modern Standard Arabic, with vowel signs added for the synthesiser (last column of `dev/voices-lines.json`), and its three reference voices were made from Arabic text too.

| Used for | Model | Licence | Files |
|---|---|---|---|
| all spoken lines, most screams | Chatterbox Multilingual V3, Resemble AI | MIT | `ResembleAI/chatterbox` on huggingface.co, commit `5bb1f6e`: `t3_mtl23ls_v3`, `s3gen_v3`, `ve` (safetensors), `grapheme_mtl_merged_expanded_v1.json` |
| coughs, groans, some screams (tags); quick decoder for choosing takes | Chatterbox Turbo, Resemble AI | MIT | `ResembleAI/chatterbox-turbo`, commit `749d1c1`: `t3_turbo_v1`, `s3gen_meanflow` (safetensors), tokenizer |
| the synthetic persons used as references; nothing of it is heard directly | Supertonic 3, (c) 2026 Supertone Inc. | sample code MIT; model BigScience Open RAIL-M (18 August 2022) | `sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2`, k2-fsa/sherpa-onnx releases, tag `tts-models` |

Code: `github.com/resemble-ai/chatterbox` (MIT, commit `ab55923`), sherpa-onnx (Apache 2.0). Choosing and checking takes: Whisper turbo (MIT). Pitch and colour: WORLD / pyworld (BSD / MIT). Neither model nor tool is shipped with the game, only the clips. Building again gives different takes: a few lines here were chosen from extra rounds with other random seeds.

## Watermark

Resemble's own program lays an inaudible watermark (Perth, MIT) over everything it generates, so that the sound can be recognised as synthetic. The build script calls the same watermarker on every finished clip, just before the MP3 is made. It carries no personal data.

## Licences as read on huggingface.co and GitHub, 23 December 2026

- **Chatterbox** (model cards of both repositories, `LICENSE` of the code: MIT, Copyright (c) 2025 Resemble AI). No conditions on the output; the card asks not to use the model for bad things.
- **Supertonic 3** (`Supertone/supertonic-3`, `LICENSE` and model card). Clause 6: the licensor claims no rights in the output; whoever generates it answers for it, and no use of it may break the licence. Attachment A lists forbidden uses. The one that matters here is (e): generated content must not be passed on without saying clearly that it is machine generated. **So the note at the top of this file has to stay with the game, and the game or its page should say that the crew voices are synthetic.** Also forbidden, and not done here: impersonating people, defaming, discriminating, harming.
