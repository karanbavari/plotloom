# @plotloom/ui-brand

Plotloom's web brand: the logo mark, the wordmark, the "Ink & Paper" theme and the bundled fonts. It replaces the upstream DeepSeek Harness artwork (`@deepseek-ai/dsh-client-ui-brand-official`, disabled in `@plotloom/bundle`).

## Colour rule (60/30/10)

| Share | Role | Light | Dark |
|---|---|---|---|
| 60% | Base surfaces: canvas, sidebar, cards | paper `#FBF8F3`, warm neutrals | ink `#14110F`, warm neutrals |
| 30% | Brand: primary buttons, active and selected states | indigo ink `#2E2A6B` | light indigo `#C9C4F7` |
| 10% | Accent: focus rings, text selection, small markers, the logo threads | marigold `#F2A93B` | marigold `#F2A93B` |

`src/client/plotloom-theme.css` reassigns DSH design tokens (`--dsw-static-neutral-bluish-*`, `--dsw-static-deepseek-*`, `--dsw-alias-brand-*`, `--dsw-alias-button-primary-*`, `--dsw-alias-bg-*`); components keep reading the same tokens. Put new colours there as tokens, never as hex values in components.

## Fonts

All fonts ship with the bundle from `@fontsource/*` (SIL Open Font License); none load from a CDN.

- UI text: Inter, with Mukta for Devanagari (Hindi and Hinglish).
- Brand wordmark: Fraunces 600.

## Slots

| Slot | Occupant |
|---|---|
| `sidebar.brand.mark` | `PlotloomMark` |
| `sidebar.brand.name` | `PlotloomWordmark` (replaces the local-build name and version badge) |
| `conversation.hero.brand.mark` | `PlotloomMark` (replaces the swimming fish on the blank home) |

## Logo files

- `assets/plotloom-mark.svg` is the source of the mark. `src/client/PlotloomMark.tsx` and the login page mark in `scripts/plotloom/rebrand.ts` repeat its paths; change all three together.
- `node scripts/plotloom/make-icons.ts` regenerates the favicons and the PWA icons in `apps/web/public/` from the SVG.
