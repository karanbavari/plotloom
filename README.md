<p align="center">
  <img src="packages/plotloom/ui-brand/assets/plotloom-mark.svg" width="88" height="88" alt="Plotloom logo">
</p>

<h1 align="center">Plotloom</h1>

<p align="center">
  <strong>Open-source AI writing studio for novels, manga, screenplays, audiobooks, poetry and articles, in Hindi, English and Hinglish.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2E2A6B" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A524.22-2E2A6B" alt="Node.js 24.22 or newer">
  <img src="https://img.shields.io/badge/languages-Hindi%20%7C%20English%20%7C%20Hinglish-F2A93B" alt="Hindi, English and Hinglish">
  <img src="https://img.shields.io/badge/status-early%20preview-F2A93B" alt="Early preview">
</p>

<p align="center">
  English | <a href="README.hi.md">हिन्दी</a>
</p>

Plotloom is a free, self-hosted AI story writer that keeps a **story bible**, a **plot board** and an **outline** for your book, and writes **one chapter at a time** so the story keeps its pacing and continuity. It runs on your own computer, saves everything as plain files in your project folder, and works with the AI model you choose: any provider that speaks the OpenAI, Anthropic or Gemini API, with your own endpoint URL and API key.

Plotloom is built on top of [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), the MIT-licensed open-source agent harness, and was designed after researching the open-source AI fiction tools listed in [Research and credits](#research-and-credits).

![Plotloom home screen with the Kohre Ka Shehar example novel open in Novel and story mode](docs/plotloom/screenshots/home.png)

## Contents

- [Why Plotloom](#why-plotloom)
- [Features](#features)
- [Writing modes](#writing-modes)
- [Use cases](#use-cases)
- [Screenshots](#screenshots)
- [Run](#run)
  - [Run from source](#run-from-source)
  - [Connect an AI model](#connect-an-ai-model)
  - [Try the example novel](#try-the-example-novel)
- [Project files](#project-files)
- [How Plotloom works](#how-plotloom-works)
- [Research and credits](#research-and-credits)
- [Roadmap](#roadmap)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License and attribution](#license-and-attribution)

## Why Plotloom

General AI chat tools are not built for long fiction:

- They rush the whole plot into one answer instead of letting a chapter breathe.
- They forget what happened three chapters ago: a character's age, a scar, who knows the secret.
- Their prose sounds machine-written: the same rhythm in every sentence, stock phrases, "a shiver ran down her spine".
- They are weak in Hindi and Hinglish, where most Indian web fiction, audio drama and shayari is written.

Plotloom works the way an author and an editor work together. The writer agent reads the story bible, the canon facts, this chapter's outline beats and the end of the previous chapter before it writes. It stays inside this chapter's beats, then a lint pass and an editor pass check the draft before you see it.

## Features

- **Story bible.** Character sheets (age, origin, role, look and dress, voice, wants, fears, secrets, relationships), locations, factions, items and numbered canon facts, each stored as a Markdown file you can edit by hand or in the Story bible page.
- **Bible approval queue.** After a chapter the AI proposes new facts with the sentence that establishes them. Nothing reaches the bible until you approve it.
- **Plot board and outline.** Acts, chapters and beats in `plot/outline.yml`, twists and turning points pinned to the chapter where they must land in `plot/board.yml`, and a foreshadowing ledger of setups and payoffs in `plot/threads.yml`.
- **Chapter-by-chapter pipeline.** Plan the beats and get your approval, draft only this chapter, run the prose lint, get an editor critique, revise only the flagged passages, then propose bible and thread updates.
- **AI-prose lint (`prose_lint`).** A fast check that needs no model call. It flags the habits that make fiction read as machine-written in English, Hindi (Devanagari) and Hinglish: stock phrases, filter verbs, told emotions, "not X but Y" constructions, em-dash overuse, uniform sentence rhythm and repeated paragraph openers.
- **Story editor.** A read-only editor agent that quotes every passage it judges, scores pacing, voice, continuity, sensory detail and dialogue from 1 to 10, and lists what to revise and what to keep.
- **Script validators.** `script_validate` checks Fountain screenplays (scene headings, character cues, notes, scene length, season and episode order) and comic scripts (page and panel numbering, lettering load, page-turn rules).
- **Hindi, English and Hinglish.** Language rules for Devanagari Hindi, Romanised Hinglish and English, with Hindi interface fonts (Mukta) bundled locally.
- **Bring your own model.** Add a provider in Settings → Models with its endpoint URL, protocol and API key. Fetch the provider's model list and pick one per session.
- **Your files, your computer.** Projects are plain folders of Markdown and YAML, easy to back up with Git. Plotloom sends text only to the AI provider you configure. Product analytics, upstream feedback forms and developer features are turned off.
- **Outline mode.** The six writing modes have a plan step: the agent reads the project and proposes a plan without changing any file until you approve it.

## Writing modes

Pick a mode for each new session. Each one is an agent preset with its own instructions, craft skills and tools.

| Mode | What it writes | Checks |
| --- | --- | --- |
| **Novel and story** | Novels, short stories and web serials, chapter by chapter, in `manuscript/ch-NNN.md` | Story bible, outline, threads, prose lint, editor critique |
| **Manga and comics** | Comic, manga and webtoon scripts page by page and panel by panel: shot, setting, action, balloons, captions and SFX | Story bible, `script_validate` for numbering, lettering load and page turns |
| **Screenplay and web series** | Feature films, shorts and OTT web series episodes as Fountain screenplays, with seasons and episodes | Story bible, `script_validate` for Fountain mistakes, scene length and episode order |
| **Audiobook script** | Audiobook and audio-drama narration scripts with pause, emphasis and pace cues and a voice tag for every character, ready for a narrator or a text-to-speech voice | Story bible |
| **Poetry and shayari** | Kavita, shayari, ghazal, nazm, doha and geet, and English sonnets, haiku and free verse, with metre, radif and qafiya awareness | Line-by-line revision |
| **Articles and titles** | Articles, blog posts, essays and newsletters, plus titles, hooks and headline variants, from a brief, an outline and checked web sources | Source checks with web search |
| **Story editor** | A critique of a chapter: scores, quoted problem passages, passages to keep, continuity notes | Reads only; never edits files |
| **Chat mode** | A plain conversation with web search, for brainstorming and research | Reads and changes no files |

Craft skills in [packages/plotloom/bundle/skills](packages/plotloom/bundle/skills): project setup, character sheet, worldbuilding, outline, chapter writing, revision, language, comic script, screenplay, audiobook, poetry and articles.

## Use cases

- **Write a novel with an AI co-writer.** Build the cast and world in the story bible, outline the acts, pin the twist to chapter 18, and write chapter by chapter without losing track of who knows what.
- **Web serials and online fiction.** Plan and keep a long-running Hindi or Hinglish serial consistent across hundreds of episodes for reading apps and self-publishing platforms.
- **Manga, comics and webtoons.** Turn a story into page-and-panel scripts an artist and letterer can draw and letter from, with the page-turn reveals in the right place.
- **Screenplays and OTT web series.** Write a pilot and a season as Fountain files that open in screenwriting apps, with scene-length and episode-order checks.
- **Audiobooks, audio dramas and podcasts.** Write narration scripts with voice tags and pause and emphasis cues for a voice artist or a text-to-speech engine.
- **Shayari, ghazal and poetry.** Draft and revise a ghazal with a fixed radif and qafiya, a doha, a nazm or an English sonnet, line by line.
- **Blogs, articles and headlines.** Go from a brief to an outline, a sourced draft and a set of title and hook variants in Hindi, English or Hinglish.
- **Self-publishing and Kindle authors.** Keep series bibles across books, check continuity, and revise machine-sounding prose before publishing.
- **Game writers and worldbuilders.** Use the story bible as a lore wiki for characters, factions, places and items, with canon facts the AI must respect.
- **Writing teachers and students.** Practise structure, pacing and dialogue with an editor that quotes the exact lines it criticises.
- **Translators and adapters.** Adapt a story between Hindi, Hinglish and English while the bible keeps names, places and facts fixed.
- **Developers.** Fork Plotloom as a starting point for a domain-specific agent studio on DeepSeek Harness: presets, skills, tools and client panels are all plugins.

## Screenshots

| | |
| --- | --- |
| ![Welcome dialog explaining the story bible, plot board and bring-your-own-model setup](docs/plotloom/screenshots/welcome.png) | ![Writing mode picker listing Novel, Manga, Screenplay, Audiobook, Poetry, Articles, Chat and Story editor modes](docs/plotloom/screenshots/writing-modes.png) |
| Welcome screen | Eight writing modes |
| ![Story bible page showing the character sheet of Meera Rawat](docs/plotloom/screenshots/story-bible.png) | ![Canon tab listing four numbered hard facts of the example novel](docs/plotloom/screenshots/canon.png) |
| Story bible: character sheet | Story bible: canon facts |
| ![Dark theme with Poetry and shayari mode and a ghazal prompt](docs/plotloom/screenshots/home-dark.png) | ![Sign-in page with the Plotloom logo](docs/plotloom/screenshots/login.png) |
| Dark theme, Poetry and shayari mode | Sign-in page for other devices |

<p align="center">
  <img src="docs/plotloom/screenshots/mobile.png" width="260" alt="Plotloom on a phone-sized screen">
</p>

## Run

### Run from source

Requirements: [Node.js](https://nodejs.org) 24.22.3 or newer, [pnpm](https://pnpm.io) (through Corepack) and Git. Plotloom is developed and tested on Linux; macOS should work the same way. On Windows, run the commands in WSL.

```sh
git clone https://github.com/karanbavari/plotloom.git
cd plotloom
corepack enable
pnpm install
pnpm run build:plotloom
pnpm plotloom ~/Writing/my-novel
```

`pnpm plotloom <folder>` creates the folder if it does not exist, starts Plotloom on `http://127.0.0.1:4270` and prints a sign-in link. Settings and sessions live in `~/.plotloom`. Add `--no-open` to skip opening the browser.

### Connect an AI model

Open **Settings → Models → Add provider** and enter:

- the endpoint URL (base URL) of your provider,
- the protocol: OpenAI Chat Completions, OpenAI Responses, Anthropic Messages or Gemini API,
- your API key, which is stored on your computer and never shown again.

Then fetch the model list and pick a model in the composer. Hosted services and self-hosted servers that expose one of these APIs can be used. A DeepSeek account or DeepSeek API key also works through the sign-in dialog.

### Try the example novel

The repository includes [examples/kohre-ka-shehar](examples/kohre-ka-shehar), a Hinglish mystery set in Shimla with three characters, two locations, a faction, an item, four canon facts, a three-chapter outline, pinned twists, foreshadowing threads, a voice profile and a first chapter.

```sh
pnpm plotloom examples/kohre-ka-shehar
```

Ask in Novel and story mode, for example: *"Chapter 2 likho: Saroj Dadi ki chai stall par Meera ko pata chalta hai ki raat ko ghanta ghar baja tha."*

## Project files

Every Plotloom project is a normal folder:

```text
STORY.md            premise, format, language, POV, tense, target length, rules
bible/              characters/, locations/, factions/, items/ (one Markdown file each), canon.md
plot/               outline.yml (acts, chapters, beats), board.yml (pinned ideas), threads.yml (foreshadowing)
style/voice.md      voice profile and your own style rules
manuscript/         ch-001.md, ch-002.md, ... (novels)
scripts/            *.fountain screenplays
comic/              page-and-panel comic scripts
.plotloom/          bible proposals waiting for approval
```

## How Plotloom works

Plotloom is a fork of DeepSeek Harness at tag `dsh-v0.3.0-rc.4`. DeepSeek Harness is an all-plugin agent harness on the Cordis framework, with a web UI, session logs, tools, sub-agents and a provider settings page. Plotloom adds its writing features as plugins and keeps upstream files nearly untouched, so upstream improvements can be merged.

| Package | Role |
| --- | --- |
| [`@plotloom/bundle`](packages/plotloom/bundle) | The `plotloom` profile, the writing-mode presets and the craft skills |
| [`@plotloom/story-bible`](packages/plotloom/story-bible) | Story bible, outline and thread tools for the model, and the bible service with its approval queue |
| [`@plotloom/ui-story-bible`](packages/plotloom/ui-story-bible) | The Story bible page: character, location, faction and item editors, canon and approvals |
| [`@plotloom/prose-lint`](packages/plotloom/prose-lint) | The `prose_lint` tool for machine-sounding prose |
| [`@plotloom/script-formats`](packages/plotloom/script-formats) | Fountain and comic-script parsers and the `script_validate` tool |
| [`@plotloom/ui-brand`](packages/plotloom/ui-brand) | Logo, Ink & Paper theme and fonts |

Launcher: [bin/plotloom.mjs](bin/plotloom.mjs). Developer notes: [AGENTS.md](AGENTS.md). Product plan: [docs/plotloom/PLAN.md](docs/plotloom/PLAN.md).

## Research and credits

Before building Plotloom we surveyed open-source AI writing tools on GitHub and the web, to learn what helps long fiction and what fails. These projects shaped the design:

- [darkliquid/novel](https://github.com/darkliquid/novel): Vale styles for AI tells and novel craft. Its English word lists are ported into `prose_lint` under the MIT license (see [THIRD_PARTY_NOTICES](packages/plotloom/prose-lint/THIRD_PARTY_NOTICES.md)).
- [jonnygreenwald/fountain-js](https://github.com/jonnygreenwald/fountain-js): the Fountain parser used by `script_validate` (MIT).
- [sam-paech/antislop-sampler](https://github.com/sam-paech/antislop-sampler) and [sam-paech/slop-forensics](https://github.com/sam-paech/slop-forensics): research on over-used phrases in model prose.
- [NousResearch/autonovel](https://github.com/NousResearch/autonovel), [voocel/ainovel-cli](https://github.com/voocel/ainovel-cli), [YILING0013/AI_NovelGenerator](https://github.com/YILING0013/AI_NovelGenerator), [raestrada/storycraftr](https://github.com/raestrada/storycraftr) and [john-paul-ruf/novel-engine](https://github.com/john-paul-ruf/novel-engine): AI novel pipelines, outlines and chapter loops.
- [Hurricane0698/novelwriter](https://github.com/Hurricane0698/novelwriter) and [loreum-app/loreum](https://github.com/loreum-app/loreum): story bibles and lore management.
- [lmparppei/Beat](https://github.com/lmparppei/Beat) and [ifrost/afterwriting-labs](https://github.com/ifrost/afterwriting-labs): Fountain screenwriting tools.

Apart from the two MIT sources marked above, these projects are credited as inspiration. Plotloom does not include their code.

## Roadmap

- Plot board page with drag-and-drop pins and a timeline.
- Context engine that picks the bible entries and earlier passages each chapter needs.
- Export to EPUB, PDF, DOCX and Fountain-to-PDF.
- Packaged desktop app and npm package.
- A model run test suite for each writing mode.

Plotloom is an early preview. The writing modes and tools have unit tests, but they have not yet been tested end to end with every model provider. Issues and pull requests are welcome.

## FAQ

### Is Plotloom free?

Yes. Plotloom is free and open source under the MIT license. You pay only your AI provider for the tokens you use.

### Does Plotloom write in Hindi and Hinglish?

Yes. Every writing mode has language rules for Devanagari Hindi, Romanised Hinglish and English, and the prose lint has Hindi and Hinglish word lists.

### Which AI models can I use?

Any model behind an OpenAI Chat Completions, OpenAI Responses, Anthropic Messages or Gemini API endpoint, plus DeepSeek through its account sign-in. The quality of the writing depends on the model you pick.

### Where are my stories stored?

In the project folder you open, as Markdown and YAML files. Session history and settings stay in `~/.plotloom` on your computer. The text of a request goes only to the AI provider you configure.

### Is Plotloom affiliated with DeepSeek?

No. Plotloom is an independent project built on the open-source DeepSeek Harness under its MIT license. It is not affiliated with or endorsed by DeepSeek.

### Can I write my own writing mode?

Yes. A writing mode is a YAML preset in [packages/plotloom/bundle/presets](packages/plotloom/bundle/presets) plus Markdown skills in [packages/plotloom/bundle/skills](packages/plotloom/bundle/skills).

## Contributing

Read [AGENTS.md](AGENTS.md) for the repository rules, then:

```sh
pnpm exec vitest run packages/plotloom
node scripts/plotloom/rebrand.ts --check
pnpm run build:plotloom
```

Keep changes to upstream DeepSeek Harness files to wiring, so upstream releases can be merged.

## License and attribution

Plotloom is released under the [MIT license](LICENSE). It is based on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) by DeepSeek and the [Cordis](https://github.com/cordiverse/cordis) framework, both MIT. Dependency licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The upstream README is kept in [README.upstream.md](README.upstream.md).
