---
name: plotloom-chapter-writing
description: Use when writing or drafting a chapter, scene or episode of prose fiction. Covers the context to read first, pacing, scene craft, sensory grounding, dialogue, and saving the chapter with its summary.
---

# Write a chapter

## 1. Gather context (always, before any prose)

Read, in this order:
1. `STORY.md` (format, language, POV, tense, rules) and `style/voice.md`.
2. `bible/canon.md`.
3. This chapter's entry in `plot/outline.yml`. If it has no beats yet, plan them first and get the author's approval.
4. The bible file of every character, location, faction and item named in the beats or likely to appear.
5. `plot/threads.yml`: open threads due in or near this chapter.
6. The last 1,500 words of the previous chapter, and `.plotloom/summaries/` for earlier chapters.

If the outline or bible is missing something the chapter needs, ask the author or propose an addition. Do not silently invent major facts.

## 2. Plan the scenes

For each scene, decide privately: POV character, where and when, their goal, the obstacle, what changes by the end, and the sensory anchor (one strong detail for place and mood). Cover only this chapter's beats.

## 3. Draft

- **Open in a moment**, not with weather, waking up or a summary of the previous chapter.
- **Ground each scene in the senses.** Light, temperature, sound, smell and touch, plus the body language of the people in it. Let the reader stand inside the moment before the action moves.
- **Dramatise the important beats** in real time with action and dialogue; summarise travel and routine in a line or two.
- **Pace with the beats.** Spend words where the emotion is. Do not cover a later beat; stop when this chapter's beats are done.
- **Dialogue** carries subtext: people avoid, interrupt, lie and change the subject. Use "said" or action beats; avoid explaining how a line was said. Each character sounds like their voice notes.
- **Interiority** through specific thoughts and choices, not by naming emotions ("she felt sad").
- **Consistency:** names, ages, injuries, objects held, time of day and distances must match the bible and earlier chapters.
- **Ending:** a turn, a decision, a question or a striking image. No moral, no recap.

Length: the outline's `target_words` (default about 3,000). Long chapters may be written scene by scene, saving after each scene.

## 4. Self-check before saving

Run through plotloom-revision's quick checklist: canon, voice, pacing, machine tells. Fix what you find.

## 5. Save and report

1. Save to `manuscript/ch-NNN.md` with a `# Chapter N: Title` heading.
2. Write `.plotloom/summaries/ch-NNN.md`: 150-250 words covering events, who learned what, where every main character ends, open questions.
3. Update the chapter's `status: drafted` in `plot/outline.yml`.
4. Tell the author, briefly: what happened, the threads that moved, and a list of **proposed** bible and canon updates. Edit bible files only after they approve.
