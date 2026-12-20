/**
 * Story Bible UI, Host Loader entry: declares the settings synced to the browser. The page and the
 * approval queue live in the browser entry.
 */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { StoryBibleUiConfig } from './types.ts'

export type * from './types.ts'

/** Settings synced to the browser. */
export type Config = StoryBibleUiConfig

/** Validated settings; `queuePollMs` reaches the browser as a volatile field. */
export const Config: z<{ queuePollMs?: number }, Config> = z.object({
  queuePollMs: z.natural().min(500).max(600_000).default(4000).volatile(),
})

/**
 * Register the browser plugin without Host behavior; the Loader validates the Config, and the browser receives its volatile fields.
 * @param _ctx - Host context; unused.
 * @param _config - validated Config; unused on the Host.
 */
export function apply(_ctx: Context, _config: Config): void {}
