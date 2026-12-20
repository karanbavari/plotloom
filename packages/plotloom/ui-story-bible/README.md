# @plotloom/ui-story-bible

Web UI for the Plotloom Story Bible ([`@plotloom/story-bible`](../story-bible/README.md)).

- **Story Bible page:** opened from the sidebar. Tabs list characters, locations, factions and items with editable forms, the canon, and the approval queue. Character forms cover every field of the `plotloom-character-sheet` skill: basics, look, background, personality, voice, want and need, relationships and arc. Unknown frontmatter fields and Markdown sections are kept on save.
- **Approvals tab:** a right-sidebar tab in a conversation that shows pending proposals for that Session's project, with approve and reject.

The page works on one project at a time: the projects are the working directories of existing Sessions, and the default is the project of the conversation last shown, else the most recent one.

## Configuration

| Field | Default | Meaning |
| --- | --- | --- |
| `queuePollMs` | `4000` | How often the approvals tab reloads the queue while it is visible, in milliseconds (500 to 600000). |

## Known Limitations

- A project needs at least one Session; the page cannot open a folder by itself.
- The approvals tab polls; it does not receive change notifications.
