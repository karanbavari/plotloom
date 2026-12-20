# Plotloom: an AI writing studio built on DeepSeek Harness

## Context
Frontier models (Opus, GPT, DeepSeek V4…) are excellent at coding but weak at long creative writing. Asked for a story, they rush the whole plot into one chapter, write generic "AI-flavoured" prose, and lose continuity across chapters. Writers of novels, manga/comics, screenplays, web series, audiobooks and poetry have no specialised tool built around how they actually work: character sheets, locations, a plot board with pinned twists, and chapter-by-chapter writing at a natural pace.

**Plotloom** is a web writing studio, launched with one command (`plotloom`), that opens a ChatGPT-style UI in the browser. It is built on **DeepSeek Harness** (MIT, github.com/deepseek-ai/deepseek-harness, npm `@deepseek-ai/dsh`, latest `0.3.0-rc.4`, tag `dsh-v0.3.0-rc.4`) and modified so that its context engine, presets, skills and compaction serve fiction instead of code. Users bring their own model: in Settings → Providers they enter an endpoint URL, an API key and the protocol, then fetch models.

Scope (owner's answers): every format in v1 (novel, manga/comic, screenplay/web series, audiobook, poetry/shayari, articles/titles), in **Hindi, English and Hinglish** from day one. Folder: `~/Downloads/Plotloom`. No app called "Plotloom" was found on the web.

### Research findings that shape the design
- **Base:** fork upstream **0.3.0-rc.4**, not `~/Projects/omega-harness` (Sandbox 3.0). Sandbox's base is `dsh-v0.1.1-rc.2`, it turns off the provider UI (`ui-settings-models`), and it is tied to the Omega login. Upstream rc.5+ already has `ui-chat` (Lexical composer), right-sidebar tabs (`ui-sidebar-right`, `ui-dockkit`, `ui-sidebar-documentpreview`) and a provider settings UI (`packages/client/ui-settings-models`: custom endpoint, write-only key, "Fetch available models").
- **Reuse from omega-harness (copy the pattern, not the branch):** the launcher in `apps/sandbox/src/sandbox.ts` (spawns `--profile web --patch <overlay>` with `DSH_SHIPPED_PRESET_ROOT`), and the tool-free Chat preset `config/omega/agent-presets/chat/agent.cordis.yml`.
- **DSH extension points:** presets are folders holding `agent.cordis.yml` and `preset.yml` (`apps/cli/config/agent-presets/*`). The persona row is `@deepseek-ai/dsh-persona`. Skills come from a `skill-filesystem` row with `customSkillDirs`. Project instructions come from `packages/context/agent-instructions`. Key-value storage is `packages/storage/storage-domain`. UI plugins register with `ctx.slots.register` into `shell.page`, `sidebar.*` and the right-sidebar tabs. Docs: `docs/cookbook/adding-a-tool.md`, `extension-cookbook.md`, `adding-a-settings-card.md`, `adding-a-conversation-node.md`, `adding-a-remote-api.md`, `docs/capability-seams.md`.
- **Ideas we borrow** (code only where the license allows; AGPL or unlicensed projects are ideas only):
  - NovWr (MIT): after each chapter, propose bible updates with evidence; the author approves each one.
  - darkliquid/novel (MIT): bible schema, aliases that match only when the character is in the scene, a token-budgeted context packet, a large prose-lint rule set.
  - ainovel-cli (Apache-2.0): one writer agent plus editors that critique and must quote the text; summaries per chapter, arc and volume; a blacklist; hash detection of manual edits.
  - autonovel (no license, ideas only): canon file, foreshadowing ledger, score gate with rollback, reader-persona panel.
  - SillyTavern World Info (AGPL, ideas only): keyword-triggered lore with priority, recursion and a budget.
  - fountain-js (MIT): Fountain parsing for screenplays.
  - Stripdown (license unknown, so our own syntax inspired by it): Markdown comic script with page → panel → speaker and a right-to-left flag for manga.
  - slop-forensics (MIT): build our own overused-phrase lists.

## Approach

### 0. Repo setup
- `git clone https://github.com/deepseek-ai/deepseek-harness ~/Downloads/Plotloom`, then check out tag `dsh-v0.3.0-rc.4` onto branch `main`. Remote `upstream` (push disabled) plus a new **private** GitHub repo `karanbavari/plotloom` as `origin`.
- Keep the MIT LICENSE and THIRD_PARTY_NOTICES. Add attribution in the README ("based on DeepSeek Harness"). Use no DeepSeek marks, following upstream BRAND_GUIDELINES.md.
- Add `AGENTS.md`/`CLAUDE.md` with the `local-dev-rules` block. Get the port from DevVault (`vault_get_port`, then `vault_record_port`) instead of 3080, and keep `.claude/launch.json` in sync.
- Internal `@deepseek-ai/dsh-*` package names stay as they are, which keeps upstream merges cheap. All Plotloom code lives in new folders: `apps/plotloom`, `config/plotloom`, `packages/plotloom/*`.

### 1. Product shell: `apps/plotloom` + `config/plotloom/cordis.patch.yml`
- The launcher `plotloom [project-dir]` follows the sandbox.ts pattern. It starts the web profile with the Plotloom overlay, uses `~/.plotloom` as its home, and opens the browser.
- The overlay:
  - keeps `ui-settings-models` enabled, so users bring their own provider;
  - sets the default preset to `novel`;
  - turns off coding-only UI (terminal, git view, trajectory, LSP, code-runtime tools);
  - sets the Plotloom name and theme.
- **Per-role models in settings:** a Writer model, an Editor/critic model, and a cheap Summariser/extractor model, each chosen from the user's configured providers.

### 2. Project format (plain files, git-friendly, readable without the app)
```
<project>/
  STORY.md              # premise, genre, tone, POV, tense, language, target length (agent-instructions candidate)
  bible/characters/*.md # frontmatter: name, aliases, age, origin, background, personality, dress, mentality,
                        #   wants/fears, voice + speech sample, relationships, first_appearance
  bible/locations/*.md  bible/factions/*.md  bible/items/*.md
  bible/canon.md        # hard facts that must never be contradicted
  plot/outline.yml      # acts → arcs → chapters → beats (status: planned/drafted/final)
  plot/board.yml        # pinned ideas: twist, turning point, climax, opening hook, with target chapter
  plot/threads.yml      # foreshadow setup → payoff ledger, open/overdue
  style/voice.md        # voice profile + user's plain-language style rules
  manuscript/ch-001.md … | scripts/ep-01.fountain | comic/issue-01.md (page/panel syntax)
  .plotloom/summaries/  # chapter / arc / volume summaries, kept up to date automatically
```
The host package `packages/plotloom/story-bible` indexes these files in `storage-domain` and watches them for manual edits by hash.

### 3. Story Bible service and model tools (`packages/plotloom/story-bible`)
- **Tools** (each one follows `docs/cookbook/adding-a-tool.md`):
  - `bible_get`, `bible_search`
  - `bible_propose_update`: changes go to an approval queue and are never written silently
  - `outline_get`, `outline_set_status`, `thread_add`, `thread_resolve`, `canon_check`
- Bible functions are exposed as a Remote for the browser, following `adding-a-remote-api.md`.

### 4. Continuity context engine (`packages/plotloom/story-context`)
Before each writing turn it builds a context packet that fits a token budget, and injects it through a system-prompt section or `agent.inject`. The packet holds:
1. Always on: STORY.md, the voice profile, canon, and where we are in the outline (current chapter's beats only).
2. Triggered entities: character, location and item entries whose name or alias appears in the beats, the last scene or the user's prompt. Priority and recursion are bounded, and aliases match only when the entity is in the scene.
3. Recency: the tail of the previous chapter (the last ~1,500 words) plus a rolling summary of chapters, arcs and volumes.
4. Open threads due in this chapter.

Anything else stays out. Older chapter summaries are compressed every N chapters (reusing `packages/compaction`).

### 5. Writing pipeline (the fix for rushed, generic prose)
For each chapter or episode:
1. **Plan:** the writer proposes scene beats from the outline and the pinned ideas, and the author edits or approves them.
2. **Pacing guard:** the writer receives only this chapter's beats. It has a target word count and a target number of scenes, and it may not resolve future beats. A "sensory/atmosphere" requirement per scene (setting, temperature, sound, body language) keeps the reader inside the moment.
3. **Draft:** only one agent writes prose.
4. **Slop lint:** a mechanical, LLM-free pass with rule sets per language: banned words in tiers, "not X but Y", em-dash rate, sentence-length variety, repeated chapter openers, filter verbs. The rules are ported to TypeScript from darkliquid/novel (MIT). Hindi and Hinglish get their own lists.
5. **Editor critique:** run on the editor model. The editor must quote the text it judges and score fixed dimensions: pacing, voice, continuity, sensory detail and dialogue.
6. **Targeted revision:** only flagged passages are rewritten. A score gate keeps the better version.
7. **After the chapter:** write the summary, propose bible and thread updates with evidence (the author approves each one), and mark the chapter as drafted.

It is implemented as a DSH workflow or skill set, and the chat shows each step as a conversation node.

### 6. Writing-mode presets (`config/plotloom/agent-presets/*`) + craft skills (`config/plotloom/skills/*`)
| Preset | Output | Format specifics |
|---|---|---|
| `novel` | `manuscript/ch-NNN.md` | scene breaks, POV/tense lock |
| `manga-comic` | `comic/*.md` | `## Page N`, `### Panel N`, description, `NAME:` dialogue, `CAPTION:`/`SFX:`, `direction: rtl` for manga, panel-count/page-turn rules |
| `screenplay` | `scripts/*.fountain` | Fountain via fountain-js. Episodes/seasons for web series. PDF export |
| `audiobook` | `audio/*.md` | narration script with pause, emphasis and voice cues, plus character voice tags |
| `poetry` | `poems/*.md` | kavita, shayari and ghazal (behr/radif/kafiya awareness), plus English forms |
| `articles` | `articles/*.md` | articles, titles, hooks, headline variants |

- Each preset is made of a persona, agent-instructions (STORY.md), skill-filesystem pointing at its craft skills, the story-bible tools, tool-todo, compaction and plan mode.
- Each preset has a language skill: Hindi (Devanagari), English and Hinglish dialogue rules.

### 7. UI (React client plugins in `packages/plotloom/ui-*`)
- **Keep DSH's chat shell,** as the owner asked. Restyle it with Omega UI v3 tokens and the 60/30/10 colour rule through `ui-theme`, following the `omega-ui` skill. The new panels follow Omega UI component patterns.
- **Left sidebar:** Projects (new project wizard: format, language, genre, premise) → Story Bible (Characters, Locations, Factions, Items, Canon) → Plot Board → Chapters.
- **Character sheet:** a form with every field from section 2 plus a portrait and relationship links.
- **Plot Board:** a corkboard of pinned twist/turning-point/climax cards that can be dragged onto chapters. Next to it, the outline tree and the foreshadow ledger, with overdue items flagged.
- **Right sidebar tabs:**
  - Manuscript editor/preview for the current chapter (Fountain and comic renderers)
  - Approval queue for bible updates
  - Lint and critique report
- **Composer:** `@character`, `@location` and `@chapter` mentions (modelled on file-reference and session-reference), a "Write next chapter" action, and a word-count target.
- **Export:** Markdown, DOCX, EPUB (novel), Fountain and PDF (screenplay), PDF (comic script).

### 8. Packaging
- `pnpm build`, then one npm package `plotloom` (`npx plotloom` / `npm i -g plotloom`), following the bundle approach upstream uses for `@deepseek-ai/dsh`.
- The desktop app (`apps/desktop`) comes later and is not in v1.

## Milestones (each is committed as soon as it is finished and tested, then pushed, per the plan-mode rule)
1. M0: repo set up, `plotloom` launcher opens the UI, provider settings work, coding UI hidden.
2. M1: project format, `novel` preset and craft skills, Hindi/English/Hinglish language skills.
3. M2: Story Bible service, tools and panels (characters, locations, canon), plus the approval queue.
4. M3: context engine, plot board, outline, foreshadow ledger.
5. M4: chapter pipeline (plan, pacing guard, draft, slop lint, editor, revision, summary).
6. M5: manga-comic, screenplay, audiobook, poetry and articles presets, with renderers and exports.
7. M6: Omega UI theming polish, npm packaging, README/docs.

## Verification
- `pnpm install && pnpm build && pnpm test` (upstream vitest suites plus new unit tests: bible parsing, context packet budget and trigger rules, the slop-lint rules with EN/HI/Hinglish fixtures, the Fountain and comic parsers).
- Start `plotloom` on the DevVault port and test in the built-in browser:
  - The owner adds a provider: endpoint, key and protocol, typed in the UI by the owner, because Claude does not enter real keys. Fetch models works.
  - Create a Hindi novel project and add 3 characters, 2 locations and 2 pinned twists. Write chapters 1–3 and check that:
    - chapter 2/3 keep character facts and canon (`canon_check` passes);
    - the pacing stays within the chapter's beats and close to the word-count target;
    - the lint report flags seeded slop phrases;
    - bible update proposals appear in the approval queue.
  - Write a 2-page manga script (rtl) and a web-series scene, and check that the Fountain PDF export renders.
  - `npx plotloom` works from a packed tarball.
