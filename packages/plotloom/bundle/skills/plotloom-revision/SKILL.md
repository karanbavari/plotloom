---
name: plotloom-revision
description: Use when editing, critiquing, polishing or revising a chapter or any piece of writing, when the author says the writing feels like AI, flat, rushed or boring, or after the prose_lint and editor steps of a new chapter. Includes the machine-prose checklist, how to read prose_lint findings, a critique format that quotes the text, and the targeted-revision steps.
---

# Revise like an editor

## Critique format

Score each dimension 1-10 and quote the exact text behind every judgement. No quote, no judgement.

| Dimension | Ask |
|---|---|
| Pacing | Does each scene earn its length? Is anything rushed or summarised that should be shown? Does the chapter stay within its beats? |
| Grounding | Can the reader see, hear and feel each place and moment? |
| Voice | Is the narrative voice steady and matched to style/voice.md? Does each character sound distinct? |
| Continuity | Any clash with canon, the bible or earlier chapters (names, ages, objects, injuries, time, distance)? |
| Dialogue | Subtext, interruption, natural rhythm in the story's language? |
| Tension | Does every scene have a goal and an obstacle, and does the chapter end on a turn? |
| Prose | Specific and fresh, or generic? See the checklist below. |

Then list the five changes that would help most, in order.

## Reading prose_lint

`prose_lint` (path or text) returns a 0-100 score, a verdict and findings with line, quoted span, rule and severity. It is mechanical: it finds patterns, not meaning.

- `error` (tier 1 `banned-phrase`): rewrite. These phrases are almost never the author's voice.
- `warning` (`not-x-but-y`, `told-emotion`, tier 2 words, `em-dash-rate`, `sentence-burstiness`, `repeated-chapter-opener`): rewrite unless the passage is deliberate, such as a character's verbal habit in dialogue.
- `info` (`filter-verb`, tier 3 cliches, `uniform-rhythm`, `stock-opener`, `em-dash-cluster`, `repeated-paragraph-opener`): look, and fix when several cluster in one passage.

Verdicts: `clean` (85+), `light-edit` (70+), `needs-revision` (50+), `heavy-revision`. A clean score does not mean the chapter is good; the editor critique judges the rest.

## Machine-prose checklist

Find and fix these. Rewrite only the flagged passages; keep everything that works.

- **Stock phrases:** "a testament to", "tapestry of", "palpable", "sent shivers down her spine", "little did he know", "in the grand scheme", "a dance of", "the weight of the world", "eyes that held a thousand", "it was as if time stood still", "a symphony of", "echoed through the halls".
- **Patterns:** "not X, but Y" contrasts; three adjectives or three clauses in a row by habit; every paragraph ending on a reflective one-liner; rhetorical questions in narration; "Somewhere, a dog barked."
- **Punctuation habits:** more than one em-dash per paragraph; semicolons in casual narration; ellipses for drama.
- **Telling emotion:** "she felt a wave of sadness", "anger surged through him". Replace with action, choice or a concrete detail.
- **Uniform rhythm:** five sentences of the same length in a row. Mix short and long.
- **Over-explaining:** stating what a gesture or line of dialogue already showed.
- **Weather openers and dream openers**, characters waking up, or looking in mirrors to describe themselves.
- **Filter verbs:** "she saw", "he heard", "she noticed", "he felt" where the thing itself can be shown.
- **Repetition:** the same distinctive word twice in a page; chapters that open the same way.
- **Hindi and Hinglish:** see plotloom-language for the language-specific list.

## Targeted revision

Revise from evidence, not from scratch:
1. List the flagged passages: every lint `error` and `warning`, the `info` findings that cluster, and every passage the editor quoted for change. Skip the passages the editor marked to keep.
2. Rewrite each flagged passage in place: the sentence or paragraph around the quote, nothing more. Keep plot facts, dialogue meaning, names and the order of events. Use `edit` with the quoted text, not a rewrite of the whole file.
3. Do not touch unflagged sentences, even to polish them. The author's and the draft's good lines survive word for word.
4. Run `prose_lint` again on the file and compare the score and the error count with the draft. Keep a rewritten passage only when the new score is at least as good and the editor's point is answered; otherwise restore that passage.
5. Report what changed: the passages rewritten (quote before and after for the important ones), the score before and after, and any editor note you chose not to follow, with the reason.

## When the author edits by hand

Respect the author's changes. Never revert them. If a manual edit changes a fact, propose the matching bible and canon update.
