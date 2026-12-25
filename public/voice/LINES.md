# Crew voices

Newly written for Gravetread and spoken by a synthesiser (Chatterbox); no recordings of real people's distress. Files are `voice/<biome>-<n>.mp3`; the source table is `dev/voices-lines.json`, the program `dev/voices-build.py`.
"About" picks the death scene the game shows. "Who": the three persons of an army are 1 to 3, none of them real. "Exaggeration" is the model's emotion control (0.5 is its normal). Coughs, groans and some screams come from tags of Chatterbox Turbo, quoted in that column.
"Heard" is what an offline speech recogniser (Whisper turbo, told the language) wrote down for the finished MP3, with the share of matching letters. Wordless clips were not put to it.
Pitch: median and range (5th to 95th percentile) of the finished clip. Arousal: `arousal()` in the build script, from pitch, range, brightness, spread of level and roughness; 0 = the average line of the same army in the first, calmest set, 1 = one standard deviation above it in every trait. It is a number, not a listener: nobody has listened yet.

## The Iron Chancel (`trench`): German

| # | Line | English | About | Who | Exaggeration | Length | Pitch | Arousal | Heard |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Feuer! Raus, raus... raus hier! | Fire! Out, out... out of here! | fire | 3 | 1.1 | 2.68 s | 404 Hz, 16 st | +2.2 | Feuer raus, raus, raus hier! (100%) |
| 2 | Ich brenne! Macht das aus! Macht das aus! | I'm burning! Put it out! Put it out! | fire | 3 | 1.1 | 2.46 s | 377 Hz, 15 st | +3.0 | Ich brenne. Mach das aus. Mach das aus. (97%) |
| 3 | Die Luke! Sie klemmt! Sie klemmt! | The hatch! It's stuck! It's stuck! | hatch | 3 | 1.1 | 2.21 s | 442 Hz, 19 st | +2.2 | die luke sie klemmt sie klemmt (100%) |
| 4 | Meine Augen! Ich seh nichts... nichts! | My eyes! I can't see... I can't see! | blind | 2 | 1.1 | 2.09 s | 489 Hz, 12 st | +2.2 | Meine Augen, ich seh nichts, nicht? (98%) |
| 5 | Mama... Mama, bitte... Mama... | Mama... Mama, please... Mama... | mother | 3 | 1.1 | 2.38 s | 383 Hz, 17 st | +3.2 | Mama, Mama, bitte Mama. (100%) |
| 6 | Luft... ich krieg... keine Luft! | Air... I can't... can't get any air! | air | 3 | 1.55 | 1.81 s | 442 Hz, 9 st | +2.4 | Luft, ich krieg keine Luft. (100%) |
| 7 | Nein, nein, nein! Ich will nicht sterben! | No, no, no! I don't want to die! | nodie | 2 | 1.1 | 2.55 s | 485 Hz, 15 st | +2.1 | nein nein nein ich will nicht sterb (97%) |
| 8 | Mein Bein! Ah, mein Bein! | My leg! Ah, my leg! | leg | 3 | 1.1 | 2.05 s | 402 Hz, 10 st | +1.9 | Mein Bein! Ah, mein Bein! (100%) |
| 9 | Aaaah! | (a scream) | scream | 1 | 1.6 | 1.58 s | 426 Hz, 12 st | +1.0 | - |
| 10 | (Husten) | (coughing) | cough | 1 | `[gasp] [cough] [cough]` | 1.13 s | 320 Hz, 15 st | +3.0 | - |
| 11 | (Stöhnen) | (groaning) | groan | 3 | `[gasp] [groan] Aah...` | 1.66 s | 261 Hz, 8 st | +0.7 | - |

## The Rime Host (`rime`): Russian

| # | Line | English | About | Who | Exaggeration | Length | Pitch | Arousal | Heard |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Горим! Горим! Прыгай, прыгай! | We're burning! We're burning! Jump, jump! | fire | 1 | 1.1 | 2.24 s | 263 Hz, 18 st | +2.4 | Горим! Горим! Прыгай! Прыгай! (100%) |
| 2 | Горю! Помогите... горю! | I'm on fire! Help... I'm on fire! | fire | 2 | 1.55 | 2.09 s | 254 Hz, 15 st | +1.7 | Горю! Помогите! Горю! (100%) |
| 3 | Люк! Люк заклинило! Не открывается! | The hatch! The hatch is jammed! It won't open! | hatch | 3 | 1.1 | 2.68 s | 232 Hz, 17 st | +2.2 | Люк. Люк заклинило. Не открывается. (100%) |
| 4 | Глаза! Не вижу... ничего не вижу! | My eyes! I can't see... can't see anything! | blind | 2 | 1.55 | 2.9 s | 252 Hz, 14 st | +1.3 | Глаза не вижу, ничего не вижу. (100%) |
| 5 | Мама... мамочка... мама... | Mama... mummy... mama... | mother | 2 | 1.1 | 2.54 s | 246 Hz, 19 st | +2.1 | Мама, мамочка, мама! (100%) |
| 6 | Не могу... дышать не могу! | I can't... I can't breathe! | air | 3 | 1.55 | 1.88 s | 200 Hz, 18 st | +1.0 | Не могу, дышать не могу. (100%) |
| 7 | Нет, нет, нет! Не хочу умирать! | No, no, no! I don't want to die! | nodie | 1 | 1.55 | 1.51 s | 275 Hz, 14 st | +2.8 | Нет, нет, нет, не хочу умирать! (100%) |
| 8 | Нога! А-а, моя нога! | My leg! Aah, my leg! | leg | 2 | 1.1 | 2.26 s | 262 Hz, 17 st | +2.5 | Нога, ааа, моя нога. (96%) |
| 9 | А-а-а-а! | (a scream) | scream | 1 | 1.3 | 2.38 s | 340 Hz, 14 st | +2.6 | - |
| 10 | (кашель) | (coughing) | cough | 2 | `[gasp] [cough] [cough]` | 0.83 s | 218 Hz, 10 st | +2.5 | - |
| 11 | (стон) | (groaning) | groan | 3 | `[gasp] [groan] Aah...` | 1.36 s | 151 Hz, 10 st | +1.8 | - |

## The Tidebound (`tide`): Japanese

| # | Line | English | About | Who | Exaggeration | Length | Pitch | Arousal | Heard |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 火だ！出ろ、出ろ！早く！ | Fire! Get out, get out! Quick! | fire | 2 | 1.55 | 2.33 s | 433 Hz, 17 st | +2.3 | はいだ出ろ出ろ早く (89%) |
| 2 | 熱い！熱い、熱い！助けて！ | It burns! It burns, it burns! Help me! | fire | 3 | 1.55 | 2.31 s | 390 Hz, 22 st | +2.7 | 熱い熱い熱い助けて (100%) |
| 3 | 開かない！ハッチが開かない！ | It won't open! The hatch won't open! | hatch | 1 | 1.55 | 1.75 s | 510 Hz, 20 st | +2.9 | 開かない!鉢が開かない! (96%) |
| 4 | 見えない！何も見えないよ！ | I can't see! I can't see anything! | blind | 1 | 1.55 | 1.72 s | 590 Hz, 17 st | +2.3 | 見えない!何も見えないよ! (100%) |
| 5 | 母さん…母さん…ごめん… | Mum... Mum... I'm sorry... | mother | 2 | 1.55 | 1.43 s | 495 Hz, 13 st | +3.5 | かさんかさんごめん (90%) |
| 6 | 息が…息が、できない… | My breath... I can't... can't breathe... | air | 3 | 1.1 | 1.51 s | 361 Hz, 23 st | +2.2 | 息が息ができない (100%) |
| 7 | 嫌だ！死にたくない、死にたくない！ | No! I don't want to die, I don't want to die! | nodie | 2 | 1.55 | 2.75 s | 561 Hz, 17 st | +2.8 | 嫌だ!死にたくない!死にたくない! (100%) |
| 8 | 足が！ああ、俺の足が！ | My leg! Aah, my leg! | leg | 2 | 1.55 | 2.21 s | 607 Hz, 10 st | +2.8 | 足が!ああ!俺の足が! (100%) |
| 9 | ああああっ！ | (a scream) | scream | 3 | 1.3 | 2.4 s | 438 Hz, 19 st | +1.5 | - |
| 10 | （咳き込む） | (coughing) | cough | 2 | `[gasp] [cough] [cough]` | 0.79 s | 100 Hz, 0 st | +0.5 | - |
| 11 | （うめき声） | (groaning) | groan | 2 | `[crying] Uuuh... [groan]` | 1.9 s | 376 Hz, 17 st | +0.9 | - |

## The Salt Column (`dune`): Arabic

| # | Line | English | About | Who | Exaggeration | Length | Pitch | Arousal | Heard |
|---|---|---|---|---|---|---|---|---|---|
| 1 | نار! اخرجوا! اخرجوا من هنا! | Fire! Get out! Get out of here! | fire | 2 | 1.55 | 2.39 s | 363 Hz, 20 st | +2.0 | نار اخرجوا من هنا (82%) |
| 2 | أنا أحترق! ساعدوني... أنا أحترق! | I'm burning! Help me... I'm burning! | fire | 2 | 1.55 | 2.84 s | 307 Hz, 20 st | +2.8 | أنا أحترق ساعدوني أنا أحترق (100%) |
| 3 | الباب! لا يُفتح! لا يُفتح! | The hatch! It won't open! It won't open! | hatch | 1 | 1.55 | 2.56 s | 426 Hz, 12 st | +2.9 | الباب لا يفتح لا يفتح (100%) |
| 4 | عيناي! لا أرى... لا أرى شيئًا! | My eyes! I can't see... can't see anything! | blind | 2 | 1.1 | 2.74 s | 382 Hz, 15 st | +2.5 | عيني لا أرى لا أرى شيئا (97%) |
| 5 | أمي... أمي، أرجوكِ... أمي... | Mama... mama, please... mama... | mother | 1 | 1.55 | 1.99 s | 410 Hz, 18 st | +2.0 | أمي أمي أرجوكي أمي (97%) |
| 6 | هواء... لا أستطيع... لا أستطيع التنفس! | Air... I can't... I can't breathe! | air | 3 | 1.1 | 2.91 s | 312 Hz, 15 st | +2.1 | هواء لا أستطيع لا أستطيع التنفس (100%) |
| 7 | لا، لا، لا! لا تتركوني أموت! | No, no, no! Don't let me die! | nodie | 2 | 1.55 | 2.9 s | 344 Hz, 20 st | +2.4 | لا لا لا لا تتركوني وموت (95%) |
| 8 | رجلي! آه، رجلي! | My leg! Ah, my leg! | leg | 1 | 1.55 | 1.53 s | 402 Hz, 18 st | +2.9 | رجلي! آه! رجلي! (100%) |
| 9 | آآآه! | (a scream) | scream | 1 | 1.3 | 2.28 s | 323 Hz, 20 st | +2.3 | - |
| 10 | (سعال) | (coughing) | cough | 2 | `[cough] [cough] [gasp] [cough]` | 1.07 s | 100 Hz, 0 st | +4.1 | - |
| 11 | (أنين) | (groaning) | groan | 3 | `[gasp] [groan] Aah...` | 1.2 s | 253 Hz, 12 st | +2.0 | - |

## The Pyre Guard (`pyre`): Italian

| # | Line | English | About | Who | Exaggeration | Length | Pitch | Arousal | Heard |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Al fuoco! Fuori, fuori! | Fire! Get out, get out! | fire | 3 | 1.1 | 2.2 s | 232 Hz, 13 st | +1.0 | Al fuoco! Fuori! Fuori! (100%) |
| 2 | Brucio! Brucio! Aiutatemi! | I'm burning! I'm burning! Help me! | fire | 1 | 1.55 | 2.6 s | 281 Hz, 22 st | +2.5 | Brucio! Brucio! Aiutatemi! (100%) |
| 3 | Il portello è bloccato! Aprite, aprite! | The hatch is jammed! Open it, open it! | hatch | 2 | 1.1 | 2.55 s | 267 Hz, 18 st | +2.9 | Il portello è bloccato. Aprite, aprite. (100%) |
| 4 | I miei occhi! Non vedo niente... niente! | My eyes! I see nothing... nothing! | blind | 2 | 1.55 | 2.9 s | 295 Hz, 20 st | +2.4 | i miei occhi non vedo niente niente (100%) |
| 5 | Mamma... voglio la mamma... mamma... | Mama... I want my mama... mama... | mother | 1 | 1.55 | 2.48 s | 266 Hz, 17 st | +1.8 | Mamma! Voglio la mamma! Mamma! (100%) |
| 6 | Non riesco... non riesco a respirare! | I can't... I can't breathe! | air | 3 | 1.1 | 2.58 s | 275 Hz, 14 st | +1.7 | non riesco non riesco a respirare (100%) |
| 7 | Non voglio morire! Non... non voglio morire! | I don't want to die! I don't... I don't want to die! | nodie | 2 | 1.55 | 2.9 s | 309 Hz, 17 st | +2.3 | Non voglio morire! Non! Non voglio morire! (100%) |
| 8 | La gamba! Ah, la mia gamba! | My leg! Ah, my leg! | leg | 2 | 1.55 | 2.36 s | 311 Hz, 18 st | +2.7 | La gamba! Ah, la mia gamba! (100%) |
| 9 | Aaaah! | (a scream) | scream | 1 | 1.3 | 2.4 s | 316 Hz, 21 st | +2.2 | - |
| 10 | (tosse) | (coughing) | cough | 2 | `[cough] [cough] [gasp] [cough]` | 1.13 s | 371 Hz, 24 st | +5.4 | - |
| 11 | (gemito) | (groaning) | groan | 3 | `[gasp] [groan] Aah...` | 1.2 s | 234 Hz, 13 st | +2.1 | - |
