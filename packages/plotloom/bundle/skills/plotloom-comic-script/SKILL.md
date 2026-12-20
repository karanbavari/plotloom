---
name: plotloom-comic-script
description: Use when writing, planning or revising a comic book, manga, graphic novel or webtoon script, or any file in comic/. Gives the Plotloom page and panel syntax, panel-description and lettering rules, panel counts, page-turn and right-to-left manga rules, and the common mistakes.
---

# Write a comic or manga script

The script is for the artist and the letterer. Every panel must be drawable from its description alone, and every balloon must fit in the panel.

Plan the story first with plotloom-outline and the bible skills; this skill covers the script itself.

## Syntax (`comic/issue-NN.md`)

```markdown
---
title: Barish, chapter 1
format: manga        # comic | manga | webtoon
direction: rtl       # rtl for manga, ltr otherwise
pages: 18            # planned page count
max_panels: 7        # optional; default 6 comic, 7 manga, 8 webtoon
---

## Page 1

### Panel 1
Wide shot. Monsoon rain over a Mumbai chawl at night. One window on the third floor is lit.

CAPTION: Mumbai, 1993.
SFX: TAP TAP TAP

### Panel 2
Close on MEERA (17) at that window, holding a torn letter against the glass.

MEERA (whisper): He promised.

## Page 2

### Panel 1 (reveal)
Full-width panel. ARJUN in the doorway behind her, soaked, ten years older than the boy in her photo.

ARJUN: Meera.
मीरा: तुम?
```

- `## Page N`, numbered from 1 with no gaps. A two-page spread is `## Pages N-M` and must start on an even page.
- `### Panel N`, numbered from 1 on every page. Tags in parentheses, comma-separated: `splash` (the panel fills the page; only `inset` panels may share it), `reveal` (must be panel 1 of an even page), `silent` (no dialogue or captions), `inset`.
- The description comes first, as plain lines. Then lettering in reading order, one balloon per line:
  - `NAME: text` dialogue; `NAME (whisper): text`, `(OFF)` for off-panel, `(thought)`, `(radio)`, `(small)`, `(burst)`.
  - `CAPTION: text`, or `CAPTION (NAME): text` for a character's narration box.
  - `SFX: KRAKOOM`, `SFX (small): drip`.
- Speaker names have no lowercase letters (ARJUN, मीरा). A description line must not start with a capitalised word and a colon, or it is read as a balloon.

## Panel descriptions

Write each description in this order, in one to three sentences: shot (establishing, wide, medium, close, extreme close, over-the-shoulder, low or high angle), place and light, who is in frame and where, what they are doing at this exact moment, and the one detail the reader must notice. Describe one moment only. "She opens the door and sees him" is two panels.

Give ages and key looks the first time a character appears, and point to their bible entry for the rest. Repeat props that matter (the letter, the scar) every time they are in frame.

## Pacing rules

- One page, one beat. Comic pages usually hold 4-6 panels, manga 5-7. Fewer, larger panels slow time down; many small panels speed it up.
- Save splash pages for the biggest moment of an issue (usually one, at most two).
- Lettering load: at most 3 balloons and about 35 words a panel, at most 25 words a balloon. If a scene needs more talk, add panels or pages.
- Page turns: page 1 is a right-hand page, so the reader turns the page before every even page. Put reveals in panel 1 of an even page. End odd pages on a hook: a question, a door opening, a face turning.
- Rhythm: after a loud page, a quiet one. Silent panels (`silent`) let a moment land.
- Webtoon (`format: webtoon`): one vertical scroll, no page turns. Use `## Page N` as scroll sections; space beats with tall panels and empty gutter for time passing.

## Manga (`direction: rtl`)

- The book reads right to left: panel 1 is at the top right, balloons are read from right to left inside a panel. Write the panels in reading order; the artist lays them out.
- Use manga grammar on purpose and name it in the description: reaction shots, speed lines, impact frames, quiet "ma" panels of scenery between beats, chibi asides for comedy.
- Sound effects are part of the art; keep them short, and note the transliteration if the book is in Hindi (धड़ाम, छपाक).

## Language

Follow plotloom-language. Dialogue in comics is shorter than prose dialogue: cut every word the art already shows. Hinglish balloons stay in the script the character speaks (Roman or Devanagari) and keep it consistent for the whole book.

## Check the script

After writing or editing, run `script_validate` with the file path. Fix every error. For each warning (panel count, lettering load, reveal placement), fix it or tell the author why the page breaks the rule on purpose.

## Common mistakes

- Two actions in one panel ("he jumps, lands and draws his sword").
- Describing what cannot be drawn: thoughts, backstory, smells, "she realises".
- Balloons that repeat what the art shows ("Look, a dragon!" next to a dragon).
- Too many words: a panel of 60 words leaves no room for the art.
- A reveal on an odd page, visible before the turn.
- Panel numbers that carry on from the last page instead of restarting at 1.
- A manga script without `direction: rtl`, or balloons listed left to right.
