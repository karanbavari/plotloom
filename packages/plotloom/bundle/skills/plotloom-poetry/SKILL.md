---
name: plotloom-poetry
description: Use when writing or revising poems, kavita, shayari, sher, ghazal, nazm, doha, geet or English forms such as sonnet, haiku, villanelle and free verse, or any file in poems/. Gives each form's rules, radif, qafiya and behr checks, matra counting, image and diction rules, and common mistakes.
---

# Write poetry, shayari and ghazal

Know the form, count the metre when the form has one, and build the poem on one emotional centre and concrete images. Follow plotloom-language for diction, nukta and Hinglish.

## File

```markdown
---
title: Barish ki raat
form: ghazal             # ghazal | sher | nazm | kavita | doha | geet | sonnet | haiku | villanelle | free-verse
language: Hindustani     # Hindi | Hindustani | Urdu-in-Devanagari | Hinglish | English
behr: 2122 2122 2122 212 # syllable weights, or chhand name for Hindi forms
radif: "है"
qafiya: "-आना"
takhallus: ""            # pen name used in the maqta, if any
---
```

One poem per file: `poems/<slug>.md`.

## Ghazal

- Built from sher (couplets), usually 5-9. Each sher is complete on its own; the ghazal need not tell a story.
- Matla: the first sher; both lines end in the radif.
- Radif: the same word or phrase that ends the second line of every sher (and both lines of the matla). It never changes.
- Qafiya: the rhyme sound just before the radif (in "दिल का आना है / फिर से जाना है", the qafiya is आना/जाना and the radif is है). It must rhyme in every sher but use a different word each time.
- Behr: every line has the same metre. Write the weights as 1 (laghu, short) and 2 (guru, long); for example ramal "2122 2122 2122 212". A long vowel or a closed syllable is 2; a short open syllable is 1. Allowed liberties (a long vowel read short at a word end, such as मेरा read मिरा) are fine when a reader would say it that way; say which ones you used.
- Maqta: the last sher, which may include the poet's takhallus.
- When the author asks for a strict ghazal, show the scansion of each line under it in a note, and mark any line that is loose.

## Sher and shayari

- Two lines. The first line sets up an image or a claim; the second turns it, and the strongest word comes last.
- A sher can be in a behr or loose; say which. Hinglish shayari is usually loose and lives on wit and rhythm.

## Nazm and kavita

- Nazm: a poem on one subject, with or without metre and rhyme, developed from start to end.
- Kavita (Hindi): chhand-based (doha, chaupai, kavitt) or mukt chhand (free verse). In free verse, line breaks still do work: break where the breath or the meaning turns.

## Doha

- Two lines, each split into 13 + 11 matras; the line ends on guru-laghu (2 1), and the two lines rhyme. Count matras: short vowel 1, long vowel 2, a conjunct makes the syllable before it long.

## Geet

- A refrain (mukhda) and stanzas (antara) that return to it; singable rhythm, simple words, a hook line.

## English forms

- Sonnet: 14 lines in iambic pentameter; Shakespearean ABAB CDCD EFEF GG with the turn in the couplet, or Petrarchan ABBAABBA + sestet with the turn at line 9.
- Haiku: three lines, about 5-7-5 syllables in English (fewer is fine), one concrete moment, a seasonal word, a cut between two images.
- Villanelle: 19 lines, two refrains, ABA tercets and a closing quatrain.
- Free verse: no fixed metre, but every line earns its break.

## Images and diction

- One emotional centre per poem. Find the image that carries it: a specific object, place, gesture or sound.
- Avoid worn images unless the author wants the classical register on purpose: dil-e-nadan, chand-sitare, aansuon ka samandar, "tapestry", "whispers of the wind", "heart of gold".
- Do not pad lines to fit the metre with filler words (to, bhi, hi, ab, yun, "so", "oh"). Rewrite the line.
- Rhyme by sound, not by spelling; never pick a word only because it rhymes.

## Revising

Revise line by line. For each change, quote the old line and the new one and give the reason (metre, image, rhyme, clarity). Keep the author's lines unless they ask.

## Common mistakes

- A "ghazal" whose radif changes between sher, or whose qafiya repeats the same word.
- Sher that only make sense together, or that all say the same thing.
- Lines of different lengths in a form that needs a fixed behr or chhand.
- Abstract nouns doing the work images should do (dard, gham, mohabbat, love, pain) in every line.
- A final line that explains the poem.
