/**
 * Render the Plotloom web app icons from `packages/plotloom/ui-brand/assets/plotloom-mark.svg`
 * into `apps/web/public/`: favicon.svg, favicon-dark.svg, apple-touch-icon.png, icon-192.png,
 * icon-512.png and icon-maskable-512.png (mark inside the maskable safe zone on a full indigo field).
 *
 * Usage (Node >= 24, from the repository root): node scripts/plotloom/make-icons.ts
 * sharp is resolved through a workspace package that already depends on it.
 */
import { copyFileSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..')
const MARK = join(ROOT, 'packages/plotloom/ui-brand/assets/plotloom-mark.svg')
const OUT = join(ROOT, 'apps/web/public')
const INDIGO = '#2E2A6B'

/** The part of the sharp API this script uses; sharp's own types do not resolve from the repository root. */
interface SharpImage {
  resize(width: number, height: number): SharpImage
  composite(layers: Array<{ input: Buffer; gravity: 'centre' }>): SharpImage
  png(): SharpImage
  toBuffer(): Promise<Buffer>
  toFile(path: string): Promise<unknown>
}
type SharpInput = Buffer | { create: { width: number; height: number; channels: 4; background: string } }
type Sharp = (input: SharpInput, options?: { density: number }) => SharpImage

const require = createRequire(join(ROOT, 'packages/attachment/attachment-local/package.json'))
const sharp = require('sharp') as Sharp

const svg = readFileSync(MARK)

copyFileSync(MARK, join(OUT, 'favicon.svg'))
copyFileSync(MARK, join(OUT, 'favicon-dark.svg'))

async function square(size: number, file: string): Promise<void> {
  await sharp(svg, { density: Math.ceil((72 * size) / 32) }).resize(size, size).png().toFile(join(OUT, file))
}

async function maskable(size: number, file: string): Promise<void> {
  // The maskable safe zone is the centre circle of 80% diameter; the mark fills 62%.
  const inner = Math.round(size * 0.62)
  const mark = await sharp(svg, { density: Math.ceil((72 * inner) / 32) }).resize(inner, inner).png().toBuffer()
  await sharp({ create: { width: size, height: size, channels: 4, background: INDIGO } })
    .composite([{ input: mark, gravity: 'centre' }])
    .png()
    .toFile(join(OUT, file))
}

await square(180, 'apple-touch-icon.png')
await square(192, 'icon-192.png')
await square(512, 'icon-512.png')
await maskable(512, 'icon-maskable-512.png')
console.log('make-icons: wrote 6 files to apps/web/public')
