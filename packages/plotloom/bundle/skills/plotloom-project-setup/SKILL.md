---
name: plotloom-project-setup
description: Use when the author starts a new story, novel, series, comic, screenplay or other writing project, or when the working directory has no STORY.md yet. Creates the Plotloom project files and interviews the author for the premise.
---

# Set up a Plotloom project

A Plotloom project is a folder of plain files the author can read without the app. Create it in the working directory unless the author names another folder.

## 1. Interview the author first

Ask with `ask_user_question`, in at most two rounds, only what you cannot infer from their message:

- Format: novel / short story / web serial, manga or comic, screenplay or web series, audiobook script, poetry, article.
- Language: Hindi (Devanagari), English, or Hinglish. Dialogue language can differ from narration language.
- Genre and tone, target reader, and two or three works it should feel like.
- Premise in one or two sentences, and the ending if the author already knows it.
- POV (first person, close third, omniscient) and tense.
- Target length: number of chapters or episodes, and words per chapter.

Do not invent the premise. If the author has only a vague idea, offer three short premise options and let them pick.

## 2. Create the files

```
STORY.md
bible/characters/        one file per character
bible/locations/         one file per location
bible/factions/
bible/items/
bible/canon.md
plot/outline.yml
plot/board.yml
plot/threads.yml
style/voice.md
manuscript/              chapters (novel); scripts/ for screenplays; comic/ for comics;
                         audio/ for audiobooks; poems/ for poetry; articles/ for articles
.plotloom/summaries/
```

Also create an empty `.plotloom/` marker folder; it marks the project root.

### STORY.md

```markdown
# <Working title>

- Format: novel
- Language: Hindi (narration), Hinglish (dialogue)
- Genre / tone: ...
- POV / tense: close third, past
- Target: 30 chapters, about 3,000 words each
- Comparable works: ...

## Premise
...

## Rules for the writer
- Things that must always hold in this story (magic rules, era, technology level, what the reader must not learn before chapter N).
```

### plot/outline.yml

```yaml
acts:
  - id: act-1
    title: Setup
    chapters:
      - id: ch-001
        title: ""
        pov: ""
        setting: ""
        beats: []
        threads: []      # thread ids this chapter sets up or pays off
        target_words: 3000
        status: planned  # planned | drafted | final
```

### plot/board.yml

```yaml
pins:
  - id: twist-1
    kind: twist          # opening-hook | turning-point | twist | midpoint | climax | ending
    idea: ""
    target_chapter: null
```

### plot/threads.yml

```yaml
threads:
  - id: thread-1
    setup: ""            # what the reader sees
    payoff: ""           # what it later means
    setup_chapter: null
    payoff_chapter: null
    status: open         # open | paid
```

### bible/canon.md

A numbered list of hard facts. Each fact names the chapter that established it, for example `3. Meera is left-handed (ch-002).`

### style/voice.md

Narrative voice in a few lines, the author's own style rules in their words, and banned words or habits. Ask the author for one paragraph they love (theirs or a favourite author's) and describe its rhythm, sentence length and diction here. Do not copy the paragraph itself into the file if it is from a published work.

## 3. Next step

Offer the next step: build the main characters (plotloom-character-sheet), the world (plotloom-worldbuilding), or the outline (plotloom-outline). For a format other than prose, also load its craft skill: plotloom-comic-script, plotloom-screenplay, plotloom-audiobook, plotloom-poetry or plotloom-articles. Poems and articles need only STORY.md and style/voice.md; skip the bible and plot files unless the author wants them.
