# @plotloom/script-formats

Parsers and validators for the two Plotloom script syntaxes, and the model-facing `script_validate` tool that the `manga-comic` and `screenplay` presets mount.

## Formats

- **Fountain** (`scripts/*.fountain`): parsed with [fountain-js](https://github.com/jonnygreenwald/fountain-js) (MIT) for title page, scenes and dialogue counts. Line-anchored checks report what makes Fountain misread a script: a scene heading with no blank line after it, a character cue followed by a blank line, unclosed `[[notes]]` or `/* boneyard */`, a missing time of day, out-of-order `# Season N` / `## Episode N` sections, scenes over about four pages and speeches over 90 words.
- **Comic script** (`comic/*.md`): Plotloom's own syntax. Frontmatter (`title`, `format: comic|manga|webtoon`, `direction: ltr|rtl`, `pages`, `max_panels`), `## Page N` or `## Pages N-M` for an even-page spread, `### Panel N` with tags `splash`, `reveal`, `silent`, `inset`, a panel description, then `NAME: text`, `NAME (modifier): text`, `CAPTION: text` and `SFX: text` lettering lines. Speaker names have no lowercase Latin letters, so Devanagari names work. The validator checks numbering, empty pages and panels, lettering load (3 balloons and 35 words a panel, 25 words a balloon), panels per page (6 comic, 7 manga, 8 webtoon by default), splash pages, and that reveals open an even page after a page turn.

The craft rules behind each check are in the `plotloom-comic-script` and `plotloom-screenplay` skills in `@plotloom/bundle`.

## Model experience

`script_validate` takes `path` (relative to the Session's working directory) or `text` with `format`. A `.fountain` or `.spmd` path is Fountain and a `.md` path is a comic script. It returns `{ format, path?, valid, errors, warnings, summary, issues, omittedIssues? }`, where each issue is `{ severity, code, line, message }`; the model reads a verdict line, the summary as JSON and one line per issue. At most 60 issues are listed per call, and the counts cover all of them. A missing file fails with the filesystem error.

## API

- `parseComic(text)` returns the page tree, statistics and issues.
- `parseFountain(text)` returns the title page, sections, scenes, statistics and issues.
- `validateScript(format, text)` returns the tool's report.

## Known limitations

- Fountain line numbers come from Plotloom's own block scan; fountain-js tokens carry no positions.
- Page estimates use a fixed 55 lines a page and fixed line widths, not a typeset layout.
- The comic syntax reads any line that starts with a capitalised name and a colon as lettering.
