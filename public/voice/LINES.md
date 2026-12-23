# Crew voices

Newly written for Gravetread; spoken by a synthesiser and acted by a program, no recordings of real people's distress. Files are `voice/<biome>-<n>.mp3`; the source table is `dev/voices-lines.json`.
"Heard" is what an offline speech recogniser (Whisper turbo, told the language) wrote down: first for the clean speech, then for the finished clip, with the share of matching letters. Wordless clips were not put to it.
Acting: see `ACT` and `WORDLESS` in `dev/voices-build.py`. Pitch: median and range (5th to 95th percentile) of the finished clip. Arousal: `arousal()` there; 0 = the average line of the same army in the first, calmer set, 1 = one standard deviation above it in every trait. It is a number, not a listener.

## The Iron Chancel (`trench`): German

| # | Line | English | Voice | Acting | Length | Pitch | Arousal | Heard, clean | Heard, finished |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Feuer! Feuer! Raus, raus! | Fire! Fire! Out, out! | M1 | panic | 1.76 s | 383 Hz, 24 st | +2.2 | Feuer, Feuer, raus, raus! (100%) | Feuer, Feuer, Maus raus! (94%) |
| 2 | Die Luke! Die Luke klemmt! | The hatch! The hatch is stuck! | M4 | panic | 1.4 s | 291 Hz, 13 st | +1.1 | Die Luke, die Luke klemmt. (100%) | Die Lücke, die Lücke klemmt. (95%) |
| 3 | Meine Augen! Ich seh nichts! | My eyes! I can't see! | M2 | shout | 1.63 s | 332 Hz, 8 st | +0.8 | Meine Augen, ich sehe nichts. (98%) | Meine Augen, ich seh nichts. (100%) |
| 4 | Mama... Mama, bitte... | Mama... Mama, please... | M2 | sob | 1.65 s | 230 Hz, 20 st | +0.7 | Mama, Mama bitte! (100%) | Mama, Mama bitte! (100%) |
| 5 | Hilfe! Ich verbrenne! | Help! I'm burning! | M1 | shout | 1.46 s | 288 Hz, 28 st | +2.1 | Hilfe, ich verbrenne! (100%) | Hilfe, ich verbrenne! (100%) |
| 6 | Luft... ich krieg keine Luft... | Air... I can't get any air... | M4 | choke | 2.39 s | 240 Hz, 28 st | +1.1 | Luft. Ich krieg keine Luft. (100%) | Luft! Ich krieg keine Luft! (100%) |
| 7 | Nein! Nein, nein, nein! | No! No, no, no! | M2 | panic | 1.29 s | 369 Hz, 16 st | +2.3 | 9999 (0%) | Nein! Nein, nein, nein, nein! (89%) |
| 8 | Wo bist du? Sag doch was! | Where are you? Say something! | M4 | shout | 1.58 s | 282 Hz, 23 st | +0.7 | Wo bist du? Sag doch was! (100%) | Wo bist du? Sag doch was! (100%) |
| 9 | Aaaah! | (a scream) | M1 | scream | 1.46 s | 378 Hz, 15 st | +1.8 | - | - |
| 10 | (Husten) | (coughing) | M4 | cough | 1.81 s | 194 Hz, 20 st | +1.7 | - | - |
| 11 | (Wimmern) | (whimpering) | M2 | groan | 1.4 s | 280 Hz, 14 st | +0.1 | - | - |

## The Rime Host (`rime`): Russian

| # | Line | English | Voice | Acting | Length | Pitch | Arousal | Heard, clean | Heard, finished |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Горим! Горим, братцы! | We're burning! We're burning, lads! | M3 | shout | 1.75 s | 233 Hz, 21 st | +3.0 | Горем, горем, братцы. (88%) | Горем, горем, братцы. (88%) |
| 2 | Люк! Люк заклинило! | The hatch! The hatch is jammed! | M5 | panic | 1.68 s | 242 Hz, 21 st | +3.1 | Люк. Люк заклинило. (100%) | Люк! Люк заклинило! (100%) |
| 3 | Глаза! Ничего не вижу! | My eyes! I can't see anything! | M35 | shout | 2.01 s | 236 Hz, 15 st | +2.6 | Глаза, ничего не вижу. (100%) | Глаза, ничего не вижу. (100%) |
| 4 | Мама... мамочка... больно... | Mama... mummy... it hurts... | M3 | sob | 2.5 s | 176 Hz, 18 st | +1.1 | Мама, мамочка больно. (100%) | Мама! Мамочка больна! (94%) |
| 5 | Помогите! Кто-нибудь! | Help! Somebody! | M5 | shout | 1.76 s | 198 Hz, 20 st | +2.5 | Помогите кто-нибудь. (100%) | Помогите кто-нибудь. (100%) |
| 6 | Дышать... дышать нечем... | Can't... there's no air to breathe... | M35 | choke | 1.95 s | 140 Hz, 23 st | +2.4 | Дышать, дышать нечем. (100%) | Дышать, дышать нечем. (100%) |
| 7 | Нет! Нет, нет, не надо! | No! No, no, please don't! | M35 | panic | 1.66 s | 245 Hz, 14 st | +3.1 | Нет, нет, нет, не надо. (100%) | Нет, нет, нет, не надо! (100%) |
| 8 | Где ты? Отзовись! | Where are you? Answer me! | M5 | shout | 1.68 s | 179 Hz, 18 st | +2.3 | Где ты? Отзовись. (100%) | Где ты, отзовись. (100%) |
| 9 | А-а-а-а! | (a scream) | M3 | scream | 1.81 s | 287 Hz, 15 st | +2.5 | - | - |
| 10 | (кашель) | (coughing) | M5 | cough | 1.4 s | 125 Hz, 22 st | +2.9 | - | - |
| 11 | (стон) | (groaning) | M35 | groan | 1.87 s | 148 Hz, 14 st | +0.7 | - | - |

## The Tidebound (`tide`): Japanese

| # | Line | English | Voice | Acting | Length | Pitch | Arousal | Heard, clean | Heard, finished |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 助けて！誰か、助けて！ | Help me! Somebody, help me! | J1 | panic | 1.84 s | 402 Hz, 15 st | +1.7 | 誰か助けて (78%) | 助けて!何か助けて! (82%) |
| 2 | 火が！熱い、熱い！ | The fire! It's hot, it's hot! | J2 | panic | 1.1 s | 438 Hz, 19 st | +1.9 | 日が暑い暑い。 (100%) | 気が熱い 熱い (88%) |
| 3 | 開かない！開かないよ！ | It won't open! It won't open! | J3 | panic | 1.1 s | 360 Hz, 19 st | +1.7 | 開かない開かないよ (100%) | 開かない開かないよ (100%) |
| 4 | お母さん…お母さん… | Mother... Mother... | J2 | sob | 1.48 s | 290 Hz, 23 st | +0.7 | おかさんおかさん (89%) | お母さんお母さん (100%) |
| 5 | 目が！何も見えない！ | My eyes! I can't see anything! | J1 | shout | 1.38 s | 367 Hz, 19 st | +0.6 | 目が何も見えない (100%) | メガンナニモミエナイ (95%) |
| 6 | 息が…息ができない… | Can't... I can't breathe... | J3 | choke | 1.86 s | 278 Hz, 31 st | +0.8 | 息が息ができない (100%) | 生きがは生きがで生きない (78%) |
| 7 | 嫌だ！嫌だ、死にたくない！ | No! No, I don't want to die! | J1 | panic | 1.88 s | 442 Hz, 36 st | +2.3 | いやだいやだ死にたくない (100%) | 嫌だ嫌だ死にたくない (100%) |
| 8 | どこだ？返事してくれ！ | Where are you? Answer me! | J3 | shout | 1.47 s | 356 Hz, 23 st | +1.2 | どこだ返事してくれ (100%) | どこだ返事してくれ (100%) |
| 9 | ああああっ！ | (a scream) | J1 | scream | 1.61 s | 506 Hz, 12 st | +1.4 | - | - |
| 10 | （咳き込む） | (coughing) | J3 | cough | 1.58 s | 226 Hz, 24 st | +2.1 | - | - |
| 11 | （うめき声） | (groaning) | J2 | groan | 1.7 s | 308 Hz, 15 st | -0.6 | - | - |

## The Salt Column (`dune`): Italian

| # | Line | English | Voice | Acting | Length | Pitch | Arousal | Heard, clean | Heard, finished |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Fuoco! Fuori, fuori! | Fire! Out, out! | I1 | panic | 1.49 s | 405 Hz, 16 st | +1.1 | Fuoco fuori fuori. (100%) | Focco fori fori! (86%) |
| 2 | Il portello! Non si apre! | The hatch! It won't open! | I2 | shout | 1.83 s | 327 Hz, 22 st | +1.5 | Il portello non si apre. (100%) | Il portello non si apre. (100%) |
| 3 | Gli occhi! Non ci vedo! | My eyes! I can't see! | I3 | shout | 1.84 s | 379 Hz, 22 st | +1.4 | Gli occhi non ci vedo. (100%) | Gli occhi non ci vedo! (100%) |
| 4 | Mamma... mamma, aiutami... | Mamma... mamma, help me... | I1 | sob | 1.91 s | 306 Hz, 19 st | +0.4 | Mamma mamma aiutami. (100%) | Mamma mamma aiutarti! (91%) |
| 5 | Brucio! Aiuto, brucio! | I'm burning! Help, I'm burning! | I3 | panic | 1.47 s | 382 Hz, 16 st | +1.9 | Brucio aiuto brucio. (100%) | Brucio aiuto brucio! (100%) |
| 6 | Aria... non respiro... | Air... I can't breathe... | I2 | choke | 1.75 s | 284 Hz, 23 st | +1.1 | Ari a non respiro. (100%) | Ariano un respiro. (97%) |
| 7 | No! No, no, ti prego! | No! No, no, I beg you! | I1 | panic | 1.43 s | 408 Hz, 13 st | +1.9 | No, no, no, ti prego. (100%) | Non ti prego! (87%) |
| 8 | Dove sei? Rispondi! | Where are you? Answer me! | I2 | shout | 1.76 s | 361 Hz, 19 st | +1.3 | Dove sei rispondi. (100%) | Dove sei, rispondi? (100%) |
| 9 | Aaaah! | (a scream) | I3 | scream | 1.93 s | 429 Hz, 15 st | +1.7 | - | - |
| 10 | (tosse) | (coughing) | I2 | cough | 1.8 s | 191 Hz, 14 st | +1.2 | - | - |
| 11 | (gemito) | (groaning) | I1 | groan | 1.93 s | 255 Hz, 12 st | -0.4 | - | - |

## The Pyre Guard (`pyre`): Latin

| # | Line | English | Voice | Acting | Length | Pitch | Arousal | Heard, clean | Heard, finished |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Ignis! Ignis! Exite! | Fire! Fire! Get out! | L1 | shout | 1.9 s | 317 Hz, 14 st | +1.7 | Onis, onis, agzite. (62%) | Onis, onis, exiter! (76%) |
| 2 | Ardeo! Ardeo! | I'm burning! I'm burning! | L3 | panic | 1.55 s | 252 Hz, 28 st | +2.5 | Ardeo, ardeo. (100%) | Ardeo, ardeo! (100%) |
| 3 | Oculi mei! Nihil video! | My eyes! I see nothing! | L2 | shout | 2.37 s | 286 Hz, 20 st | +2.2 | Oculi mei neki il video. (92%) | Oculi mei, nikio video. (89%) |
| 4 | Mater... mater mea... | Mother... my mother... | L1 | sob | 2.04 s | 156 Hz, 24 st | +1.2 | Mater i mater mea. (96%) | Maturii matamea! (74%) |
| 5 | Porta clausa est! Aperite! | The hatch is shut! Open up! | L2 | panic | 2.33 s | 233 Hz, 16 st | +1.7 | Porta clausa est aperite. (100%) | Porta clausanes, apenite. (88%) |
| 6 | Non possum... spirare... | I can't... breathe... | L3 | choke | 2.08 s | 281 Hz, 18 st | +1.8 | Non possum spirare. (100%) | Non posso respirar. (81%) |
| 7 | Nolo mori! Nolo mori! | I don't want to die! I don't want to die! | L3 | panic | 2.14 s | 176 Hz, 12 st | +0.7 | Nolamori, nolamoris. (85%) | Nolamori, nolamores! (79%) |
| 8 | Ubi es? Responde mihi! | Where are you? Answer me! | L1 | shout | 2.31 s | 204 Hz, 20 st | +2.0 | UBS responde Mickey. (76%) | UBS responde Miki. (88%) |
| 9 | Aaaah! | (a scream) | L2 | scream | 1.73 s | 362 Hz, 18 st | +2.5 | - | - |
| 10 | (tussis) | (coughing) | L3 | cough | 1.66 s | 196 Hz, 15 st | +1.1 | - | - |
| 11 | (gemitus) | (groaning) | L1 | groan | 2.19 s | 225 Hz, 22 st | +0.9 | - | - |
