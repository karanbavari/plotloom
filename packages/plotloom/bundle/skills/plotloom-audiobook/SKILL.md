---
name: plotloom-audiobook
description: Use when writing, adapting or revising an audiobook or audio drama script, or any file in audio/. Gives the narration cue syntax (pause, emphasis, pace, tone, SFX, music), character voice tags, writing-for-the-ear rules, length targets and common mistakes.
---

# Write an audiobook or audio-drama script

The listener hears every line once, at the narrator's speed. Write for the ear, and give the narrator (a person or a text-to-speech voice) the cues they need.

Plan the story with plotloom-outline and the bible skills. To adapt an existing novel chapter, read `manuscript/ch-NNN.md` and rewrite it for the ear; never only add cues to page prose.

## Files

- `audio/voices.md`: the cast list.
- `audio/ch-NNN.md`: one script per chapter.

### audio/voices.md

```markdown
# Voices

- NARRATOR: warm female voice, 40s, unhurried, light Lucknow Hindi accent.
- MEERA: 17, bright, quick, rises in pitch when nervous; Hinglish, Roman-script English words.
- ARJUN: 27, low, slow, clipped sentences; Hindi with Bambaiya colour.
```

Each tag gives age, pitch, pace, texture and accent or language mix. A new speaking character gets a tag before their first line.

## Script syntax

```markdown
---
chapter: 1
title: Barish
narrator: NARRATOR
target_minutes: 20
---

[music: soft sitar, fades under]

Mumbai, 1993. The rain had not stopped for three days. [pause 1s]

Meera stood at the window with the letter.

[VOICE: MEERA] [tone: whispered] He promised he would come back.

[sfx: a door opening behind her] [beat]

[VOICE: ARJUN] Meera.

[pause 2s]

## Scene 2
```

- Narration is plain paragraphs in the narrator's voice.
- Dialogue: `[VOICE: NAME] line`. Use the exact tag from voices.md.
- Cues in square brackets, inline or on their own line:
  - `[pause 1s]`, `[pause 2s]`; `[beat]` for a short breath.
  - `[emphasis]word[/emphasis]` on at most one word per sentence.
  - `[pace: slow]` / `[pace: fast]` / `[pace: normal]` until the next pace cue.
  - `[tone: whispered]`, `[tone: angry]`, `[tone: laughing]` for the next line only.
  - `[sfx: ...]` and `[music: ...]` describe sound beds for an audio drama; leave them out of a plain single-narrator audiobook unless the author wants them.
  - `[say: Arjun = ur-JUN]` pronunciation notes for unusual names and words, once, at first use.
- `## Scene N` marks a scene break; put `[pause 2s]` before it.

## Writing for the ear

- About 150 words a minute. A 20-minute chapter is about 3,000 words.
- Short and medium sentences, one idea each, subject and verb early. Read each sentence aloud in your head; rewrite anything you stumble on.
- Fewer characters per scene than on the page; name the speaker in narration when three or more people talk.
- Give names that sound different (not Meera and Meena in one scene).
- Replace visual devices: no tables, lists, footnotes, italics for thoughts, or "as shown above". Say it.
- Use repetition and signposting a page would not need: a returning phrase, a clear "That night", "Three days later".
- Cues serve the story. Pause before a reveal and after a line that should land; do not pause every sentence.

## Language

Follow plotloom-language. For Hindi narration, keep words a listener can follow at speed; heavy Sanskrit-origin vocabulary is harder by ear. For Hinglish, write English words in Roman script so the narrator pronounces them as English.

## Common mistakes

- Page prose with cues sprinkled on top, still full of long sentences and visual tricks.
- A voice tag missing from voices.md, or a character's voice changing between chapters.
- Emphasis on several words in one sentence, which makes the reading sound shouted.
- Dialogue tags on every line in a two-person scene, which slows the ear.
- Sound cues that describe what the narration already says.
