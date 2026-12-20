---
name: plotloom-chapter-writing
description: Use when writing or drafting a chapter, scene or episode of prose fiction. Covers the context to read first, the chapter pipeline (plan, draft, prose_lint, editor critique, targeted revision, summary), pacing, scene craft, sensory grounding, dialogue, and saving the chapter with its summary.
---

# Write a chapter

A chapter goes through six steps, in order: **plan → draft → prose_lint → editor critique → targeted revision → summary and bible proposals.** Do not skip a step or merge two of them. Tell the author briefly when each step finishes.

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

For each scene, write down: POV character, where and when, their goal, the obstacle, what changes by the end, and the sensory anchor (one strong detail for place, light, temperature, sound or body language). Cover only this chapter's beats, with a target word count per scene that adds up to the chapter's `target_words`.

Show the scene plan to the author and wait for approval before drafting, unless they already approved these beats in outline mode.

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

## 4. Lint the draft

Save the draft to `manuscript/ch-NNN.md` first, then call `prose_lint` with that path. It compares the chapter's opening with the other chapters in `manuscript/` too. Note the score and every `error` and `warning` finding. Do not revise yet: the editor sees the same draft.

## 5. Editor critique

Call the `editor` tool with a request like:

> Critique manuscript/ch-NNN.md (chapter N of the outline). The prose_lint score was S; its error and warning findings were: … Quote every passage you judge.

Pass the lint findings in the request so the editor does not repeat the run. If the author named an editor model, pass it as the route. Wait for the critique; it arrives as the child's completion notice. The editor scores pacing, voice, continuity, sensory detail and dialogue, lists flagged passages with quotes and line numbers, and names passages to keep.

## 6. Targeted revision

Follow plotloom-revision's "Targeted revision" steps: rewrite only the passages that the lint or the editor flagged, keep every other sentence word for word, then run `prose_lint` again on the file. Keep the revision only if its score is at least as good as the draft's and the editor's continuity notes are fixed; otherwise restore the draft's version of the passages that got worse. Do one revision pass, a second only for remaining `error` findings or continuity problems.

## 7. Summary and bible proposals

1. Make sure `manuscript/ch-NNN.md` holds the kept version, with a `# Chapter N: Title` heading.
2. Write `.plotloom/summaries/ch-NNN.md`: 150-250 words covering events, who learned what, where every main character ends, open questions.
3. Update the chapter's `status: drafted` in `plot/outline.yml`.
4. Tell the author, briefly: what happened, the threads that moved, the lint score before and after revision, the editor's scores, and a list of **proposed** bible, canon and thread updates. Give each proposal its evidence: the quoted line from the chapter and the file it would change. Edit bible files only after they approve each one.
