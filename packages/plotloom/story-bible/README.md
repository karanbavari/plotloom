# @plotloom/story-bible

Story Bible for a Plotloom project: reads and edits the project's bible, canon, outline and threads, and keeps the author in control of every bible change through an approval queue.

## Project files

All paths are relative to the Session working directory (the project root).

| Path | Contents |
| --- | --- |
| `bible/<kind>/<slug>.md` | One entry. `kind` is `characters`, `locations`, `factions` or `items`. YAML frontmatter (`name`, `aliases`, other fields) and a Markdown body. |
| `bible/canon.md` | Numbered hard facts (`1. Meera is left-handed (ch-002).`). |
| `plot/outline.yml` | `acts[]` with `chapters[]`: `id`, `title`, `pov`, `setting`, `beats`, `threads`, `target_words`, `status` (`planned`, `drafted`, `final`). |
| `plot/board.yml` | `pins[]`: ideas pinned to a target chapter. |
| `plot/threads.yml` | `threads[]`: foreshadowing setups and payoffs with `status` `open` or `paid`. |
| `.plotloom/proposals/<id>.json` | Pending, approved and rejected bible proposals. |

Files that fail to parse are reported as problems; the rest of the project still loads. Outline and thread edits keep YAML comments.

## Model tools (`@plotloom/story-bible/tools`)

Mounted by the novel, manga-comic, screenplay and audiobook presets. Every tool resolves the project from the calling Session's working directory.

- `bible_get`: one entry in full, named by slug, name or alias.
- `bible_search`: entries matched by name or alias; a passage returns every entry it mentions; an empty query lists all.
- `bible_propose_update`: queues a proposal (entry fields, body text to append, or one canon fact). It never writes `bible/`.
- `outline_get`: the whole outline, or one chapter with its pins and threads.
- `outline_set_status`: sets a chapter's status.
- `thread_add`, `thread_resolve`: add an open thread, mark one paid.

## Model Experience

The model reads the bible before writing and proposes facts afterwards; only the author's approval changes the bible. Tool errors name candidates when a name is ambiguous and list the accepted values when an argument is invalid.

## Remote (`storyBible`)

The default export is the `storyBible` Typert service. Each method takes a `WorkspaceFileScope` (the Session whose working directory is the project) and runs file operations for one root in order: `snapshot`, `saveEntry`, `saveCanon`, `approve`, `reject`. Approving an entry proposal merges its fields (a `null` value removes a field), creates the entry when it does not exist, and appends body text; approving a canon proposal adds the next numbered fact. Errors use `story-bible/proposal-not-found` and `story-bible/invalid-entry`.

## Known Limitations

- Proposals are not tied to the Session that made them, and the queue has no change notification; the client polls.
- Approving a proposal for an entry that the author edited meanwhile merges into the current file without a conflict check.
