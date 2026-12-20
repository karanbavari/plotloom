---
name: plotloom-character-sheet
description: Use when creating, deepening or checking a character for a story, or when the author describes a new character. Writes the character file in bible/characters/ with background, personality, look, dress, mentality, voice and relationships.
---

# Build a character sheet

One file per character: `bible/characters/<slug>.md`. The frontmatter is what Plotloom indexes and triggers on; the body is for depth.

```markdown
---
name: Meera Rathore
aliases: [Meera, Meeru, Inspector Rathore]
role: protagonist          # protagonist | antagonist | supporting | minor
age: 29
origin: Jodhpur, Rajasthan
occupation: Police inspector
first_appearance: ch-001
status: alive
relationships:
  - with: arjun-rathore
    kind: elder brother
    note: owes him money, resents it
---

## Look and dress
Height, build, face, the one detail a reader remembers. What they wear on an ordinary day and why (money, job, vanity, grief).

## Background
Where they grew up, family, class, education, the wound that shaped them. Only what matters for the story.

## Personality and mentality
How they see the world; three traits that pull against each other; what they believe about themselves that is not true.

## Want and need
- Want (external goal in the story):
- Need (what they must learn or accept):
- Fear:
- Secret:

## Voice
How they talk: vocabulary, sentence length, language mix, verbal habits, what they never say. Two or three sample lines of dialogue in the story's language.

## Arc
Where they start, the turning point, where they end (if known).
```

## Rules

- Ask the author before deciding age, death, family ties, secrets or the arc of a main character. Propose two or three options when they are unsure.
- Give every character a different voice. Read the voices of existing characters before writing a new one and avoid copies.
- Aliases list every name the text uses for the character (nicknames, titles, relationship names such as "Bhaiya"), so continuity checks can find them.
- When a chapter establishes a new fact about a character, propose adding it to the sheet and to `bible/canon.md`, then wait for approval.
- Avoid stock descriptions ("piercing eyes", "a mysterious past"). One specific, odd detail beats five generic ones.
