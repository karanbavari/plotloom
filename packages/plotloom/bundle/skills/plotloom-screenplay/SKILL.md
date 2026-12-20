---
name: plotloom-screenplay
description: Use when writing, planning or revising a screenplay, short film, TV pilot or web series episode, or any .fountain file in scripts/. Gives the Fountain syntax, season and episode layout for web series, scene and dialogue craft, page-length targets and common mistakes.
---

# Write a screenplay or web series

Plan the story first with plotloom-outline and the bible skills; this skill covers the script itself. Write only what the camera sees and the audience hears.

## Files

- A film or short: `scripts/<slug>.fountain`.
- A web series: one file per episode, `scripts/s01e01.fountain`, `scripts/s01e02.fountain`. The series bible (premise, characters, season arc) stays in STORY.md and bible/; each episode's beats live in plot/outline.yml under its season.

## Fountain syntax

```fountain
Title: Gali Number 5
Credit: Written by
Author: A. Writer
Draft date: 20 December 2026

# Season 1

## Episode 1: Barish

### Cold open

INT. CHAI STALL - NIGHT

Rain hammers the tin roof. RAVI (30s) wipes glasses that are already clean.

RAVI
(not looking up)
Band hai. We're closed.

PRIYA (V.O.)
Mere liye nahi.

Priya steps out of the dark, dripping, a bag over her shoulder.

CUT TO:

EXT. GALI - CONTINUOUS
```

- Title page: `Key: value` lines at the very top, then a blank line.
- Scene heading: `INT.`, `EXT.`, `INT./EXT.` or `EST.`, the place, ` - `, the time (DAY, NIGHT, CONTINUOUS, LATER). A blank line before and after. Force any other heading with a leading dot: `.FLASHBACK - 1993`.
- Action: plain paragraphs, present tense. Capitalise a character's name the first time they appear, with their age.
- Character cue: the name in capitals on its own line; extensions `(V.O.)`, `(O.S.)`, `(CONT'D)`. Force a name with lowercase or Devanagari letters with `@`: `@मीरा`.
- Dialogue: the lines directly under the cue, with no blank line between. Parenthetical `(quietly)` on its own line inside the dialogue.
- Dual dialogue: add `^` after the second cue.
- Transitions: capitals ending in `TO:` (`CUT TO:`, `SMASH CUT TO:`), or force with `>`.
- Sections `#`, `##`, `###` organise the file (season, episode, act) and do not print. Synopses start with `=`. Notes are `[[...]]`, cut text is `/* ... */`, a page break is `===`.
- Centered text: `>THE END<`.

## Craft rules

- One page is about one minute. Most scenes run 1-3 pages. Enter the scene as late as possible and leave as soon as its turn lands.
- Every scene has a goal, an obstacle and a turn. Name them in the plan; if a scene has no turn, cut or merge it.
- Action blocks of at most four lines. Show behaviour, not feelings: "She folds the letter smaller and smaller" rather than "She is anxious".
- No camera directions (ANGLE ON, PAN) unless the author asks; let the action lines imply the shot.
- Dialogue: subtext over statement, short lines, interruptions, each character's own voice and language mix from their bible entry. Break any speech longer than about five lines with action or another voice.
- Hinglish dialogue is written the way it is spoken, in Roman script unless STORY.md says Devanagari. Keep each character's mix consistent.

## Web series structure

- Length: usually 20-30 pages for a half-hour episode, 8-15 for a short-form episode, 45-60 for an hour.
- Shape: cold open or hook in the first 2 pages, two or three act breaks (`### Act one` …), a tag or cliffhanger at the end.
- Every episode moves the season arc and at least one thread in plot/threads.yml, and has a story of its own that resolves or turns.
- Keep a running "previously" list of facts established per episode in bible/canon.md; later episodes must not contradict it.

## Check the script

After writing or editing, run `script_validate` with the file path. Fix every error (a scene heading glued to the next line, unclosed notes). For each warning (missing time of day, a cue with no dialogue, a long scene or speech, episode numbering), fix it or tell the author why it is on purpose.

## Common mistakes

- A blank line between a character cue and the dialogue: Fountain then reads both as action.
- No blank line after a scene heading: the heading turns into action.
- Novel prose in action lines: backstory, thoughts, "we see", adjectives piled up.
- Every scene starting with a character waking up or arriving, and ending with them leaving.
- On-the-nose dialogue that states the theme or explains the plot ("As you know, brother…").
- An episode that ends on a recap instead of a turn.
