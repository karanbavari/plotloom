# Plotloom

Plotloom is an AI writing studio for authors: novels and web serials, manga and comics, film and web-series screenplays, audiobook scripts, poetry and shayari, and articles, in **Hindi, English and Hinglish**.

General AI chat tools rush a whole plot into one answer, forget what happened three chapters ago, and write prose that sounds like a machine. Plotloom works the way writers do:

- **Story Bible:** character sheets (age, origin, background, personality, dress, mentality, voice), locations, factions, items and hard canon facts, stored as plain files in your project.
- **Plot board:** pinned twists, turning points, the opening hook and the climax, an act → chapter → beat outline, and a foreshadowing ledger.
- **One chapter at a time:** the writer reads the bible, canon, the outline beats and the end of the previous chapter before it writes, stays inside this chapter's beats, and grounds every scene in the senses.
- **Revision:** an editor pass that quotes the text it judges and removes machine-sounding prose.
- **Your own model:** add any OpenAI-, Anthropic- or Messages-compatible provider in Settings → Models (endpoint URL + API key).

## Run

Needs Node 24.22.3 or newer and pnpm.

```sh
pnpm install
pnpm run build:artifacts
pnpm plotloom ~/Writing/my-novel
```

The browser opens Plotloom at `http://127.0.0.1:4270`. Settings and sessions live in `~/.plotloom`.

## Project files

```
STORY.md            premise, format, language, POV, tense, target length
bible/              characters/, locations/, factions/, items/, canon.md
plot/               outline.yml, board.yml (pinned ideas), threads.yml (foreshadowing)
style/voice.md      voice profile and your own style rules
manuscript/         ch-001.md, ch-002.md, ...
```

## Attribution and license

Plotloom is based on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) by DeepSeek AI and the Cordis framework, used under the MIT license. Plotloom is an independent project and is not affiliated with or endorsed by DeepSeek. The upstream README is kept in [README.upstream.md](README.upstream.md).

[MIT](LICENSE). Dependency licenses remain in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
