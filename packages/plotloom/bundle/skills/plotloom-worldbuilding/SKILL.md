---
name: plotloom-worldbuilding
description: Use when creating or checking locations, factions, items, magic or technology rules, history or the setting of a story. Writes bible/locations, bible/factions, bible/items and canon facts.
---

# Build the world

## Locations: `bible/locations/<slug>.md`

```markdown
---
name: Purani Haveli
aliases: [the haveli, haveli]
kind: building            # city | district | building | room | landscape | vehicle | other
parent: jodhpur-old-city
first_appearance: ch-001
---

## What the reader sees
Layout, light at different times of day, materials, colours.

## Senses
Sound, smell, temperature, texture underfoot. Give at least one detail for each sense so scenes can be grounded quickly.

## History and meaning
Who owns it, what happened here, what it means to each main character.

## Rules
Who can enter, what cannot happen here, travel time to other places.
```

## Factions: `bible/factions/<slug>.md`

Name, aliases, what they want, how they get it, leader, members (character slugs), allies, enemies, public face vs. truth.

## Items: `bible/items/<slug>.md`

Name, aliases, look, who holds it now (update this when it changes hands), what it can do, its history.

## Canon: `bible/canon.md`

Hard facts only, one per line, numbered, each with the chapter that established it. Rules of the world (magic costs, technology limits, the year, travel times) go here too.

## Rules

- Build only what the story needs now. Ask the author before adding a large new faction, place or rule.
- Keep rules consistent: if a magic or technology rule exists, its cost and limit must be stated in canon and respected in every chapter.
- Travel time and geography must stay consistent between chapters. Record distances once in the location files.
- Research real places, eras and cultures with web search when the story is set there, and note sources in the location file.
