---
name: plotloom-articles
description: Use when writing, outlining or editing an article, blog post, essay, newsletter, explainer, listicle or opinion piece, or when the author asks for titles, headlines, hooks, subheads or headline variants, or any file in articles/. Gives the brief, structures, hook types, headline rules, fact-checking rules and common mistakes.
---

# Write articles, titles and hooks

## Brief first

Before writing, settle with the author (ask only for what is missing):

- Reader: who they are and what they already know.
- Takeaway: the one thing the reader should know, feel or do afterwards, in one sentence.
- Angle: why this piece, why now, and what makes it different from what is already published.
- Form and length: explainer, how-to, list, opinion, reported feature, newsletter; target words.
- Language and register, and where it will be published.

## Files

```markdown
---
title: ""
reader: ""
angle: ""
target_words: 1200
status: outline     # outline | draft | edited | final
headlines: []       # variants, the chosen one first
---
```

`articles/<slug>.md` holds the piece; `articles/<slug>.sources.md` lists every source with its link, what it supports and the date checked.

## Structures

- Explainer: hook, the question, the short answer, the details in order of importance, what it means for the reader.
- How-to: the result first, what you need, numbered steps with one action each, common problems, next step.
- List: a promise in the headline, items of equal weight, each with a concrete example; the strongest item first or last.
- Opinion: the claim in the first paragraph, the best counter-argument stated fairly, evidence, what should change.
- Feature: a scene or person, the wider story, the stakes, the turn, back to the scene.

## Hooks

Use one of these, never a definition or "In today's fast-paced world":

- A scene: a person at a moment ("At 6 a.m., Ravi had already sold forty cups of chai.").
- A surprising fact or number, with its source.
- A sharp question the piece answers.
- A clear promise ("By the end of this, you'll know…").
- A contrast or a quote that sets up the tension.

## Headlines and titles

- Offer 5-10 variants across types: direct benefit, number, question, how-to, curiosity gap, contrarian, and a plain SEO title with the search phrase near the front.
- Keep each under about 70 characters; front-load the important words.
- The piece must pay off every promise its headline makes. No clickbait, no "You won't believe".
- Mark one recommendation and say why. Write subheads that state the point of their section.
- For Hindi and Hinglish headlines, write the way the publication's readers search and speak; do not translate an English headline word by word.

## Facts and sources

- Never invent a fact, number, quote, study, name or link. Check claims with web search and fetch, record the source, and mark what you could not check as [needs source].
- Quote exactly and attribute. Paraphrase in your own words, and keep any quote short.
- Prefer primary sources (the report, the court order, the data) over articles about them, and note dates: numbers go stale.

## Style

- One idea per paragraph, the point first. Paragraphs of 1-4 sentences for screens.
- Specific beats general: names, places, numbers, examples.
- Cut throat-clearing and filler: "it is important to note", "in conclusion", "delve", "unlock", "game-changer", "navigate the landscape", "in the realm of".
- End on what the reader can do or think about next, not a summary.
- Run plotloom-revision for the machine-prose checklist before calling a draft done.

## Common mistakes

- A first paragraph that warms up instead of starting.
- Headlines that overpromise or that do not match the piece.
- Unchecked numbers and quotes, or sources that only repeat each other.
- Every section the same length and shape; every paragraph ending on a neat line.
- A conclusion that repeats the introduction.
