# @plotloom/prose-lint

Mechanical prose lint for Plotloom chapters. It flags the habits that make fiction read as machine-written, in English, Hindi (Devanagari) and Hinglish, without calling a model, and registers the `prose_lint` tool the writing presets use between drafting and the editor critique.

## Use this package

Mount the plugin in a preset's plugin list; it needs the `tools`, `fs` and `workingDirectory` services:

```yaml
- id: tool-prose-lint
  name: '@plotloom/prose-lint'
```

Every configuration field is optional:

| Field | Default | Meaning |
|---|---|---|
| `maxEmDashesPer1000Words` | `8` | Above this rate (and at least 3 dashes) the text gets an `em-dash-rate` warning |
| `maxEmDashesPerParagraph` | `2` | A paragraph with more dashes gets an `em-dash-cluster` finding |
| `minBurstiness` | `0.35` | Below this sentence-length coefficient of variation the text gets a `sentence-burstiness` warning |
| `minSentencesForBurstiness` | `8` | Shorter texts skip the burstiness rule |
| `uniformRunLength` | `5` | Consecutive sentences of near-equal length that make a `uniform-rhythm` finding |
| `paragraphOpenerRun` | `3` | Consecutive paragraphs opening with the same word that make a `repeated-paragraph-opener` finding |
| `maxFindings` | `200` | Most findings returned in one report |
| `maxFileBytes` | `4194304` | Largest chapter file read |
| `maxComparedChapters` | `500` | Most sibling chapters read for the opener comparison |

The package entry exports only the plugin and the report types (`ProseLintReport`, `ProseFinding`, …). The lint itself is a pure function in `src/lint.ts` that the tool calls; other packages reach it through the `prose_lint` tool.

## Rules

| Rule | Severity | Flags |
|---|---|---|
| `banned-phrase` | error / warning / info by tier | Tier 1 stock machine phrases ("a testament to", "उसे क्या पता था", "time jaise ruk gaya"); tier 2 overused words ("tapestry", "अविस्मरणीय"); tier 3 cliches that are fine once ("jaw clenched", "गहरी साँस ली") |
| `not-x-but-y` | warning | "not just X, but Y", "It wasn't X. It was Y", "सिर्फ़ X नहीं था, बल्कि Y", "na sirf X balki Y" |
| `told-emotion` | warning | Named emotions: "felt a wave of dread", "उसे गुस्सा आया", "bahut udaas thi" |
| `filter-verb` | info | "she saw", "he heard", "उसने महसूस किया", "usne dekha" |
| `em-dash-rate`, `em-dash-cluster` | warning, info | Em-dashes (`—`, spaced ` -- ` and ` – `) per 1,000 words and per paragraph |
| `sentence-burstiness`, `uniform-rhythm` | warning, info | Low variation of sentence lengths over the text; runs of near-equal sentences |
| `stock-opener` | info | A chapter opening on weather, waking up, a dream or a mirror |
| `repeated-chapter-opener` | warning | The same first three words, or the same stock opener, as another chapter in `manuscript/` |
| `repeated-paragraph-opener` | info | Several paragraphs in a row starting with the same word |

Markdown headings, front matter, code blocks, comments and emphasis markers are ignored; line numbers still refer to the file. Devanagari matching treats nukta and candrabindu spelling variants as equal.

## Score

The score starts at 100. Each finding weighs 8 (error), 4 (warning) or 1.5 (info); the weighted sum per 1,000 words (at least 300 words are assumed) times 0.5 is subtracted. The text-wide `sentence-burstiness` and `em-dash-rate` findings subtract 20 and 10 points instead. Verdicts: `clean` at 85 and above, `light-edit` at 70, `needs-revision` at 50, `heavy-revision` below.

## Model Experience

The tool takes exactly one of `path` (a chapter file) or `text` (a passage), and an optional `language` (`auto`, `en`, `hi`, `hinglish`). A file inside a folder named `manuscript` is compared with the other `.md` files there. The model sees a score line, metrics, one line per finding with its line, column, severity, rule and quoted span, and each phrase rule's guidance once. The structured value carries the full report.

## Known Limitations and Deferred Work

- Phrase lists are regular expressions, not a parser: they miss paraphrases and can flag a phrase inside dialogue where a character really talks that way. Treat findings as prompts to look, not verdicts.
- Hinglish detection relies on romanized Hindi function words; a short Hinglish passage with few of them is linted as English. Pass `language` when it matters.
- Hindi sentence splitting uses `।`, `॥`, `?`, `!`, `.` and `…`; English abbreviation handling covers common titles only.
- The opener comparison reads only the chapter's own `manuscript/` folder, local files only.

## Third-party code

Rule ideas and the English lists are ported from darkliquid/novel (MIT); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
