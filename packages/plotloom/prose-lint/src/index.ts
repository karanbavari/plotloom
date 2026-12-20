/**
 * Plotloom's mechanical prose lint: LLM-free rule sets for English, Hindi and Hinglish that flag machine-prose
 * tells, and the `prose_lint` model tool over them. The entry named-exports `name`, `inject`, `Config` and
 * `apply`, plus the report types; the lint itself stays internal to the package.
 * @module @plotloom/prose-lint
 */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { DEFAULT_THRESHOLDS } from './lint.ts'
import { proseLintTool } from './tool.ts'

export type * from './types.ts'

export const name = 'plotloom-prose-lint'
export const inject = ['tools', 'fs', 'workingDirectory']

/** Plugin configuration: rule thresholds and file-reading bounds; every field has a default. */
export interface Config {
  /** Above this many em-dashes per 1,000 words the text gets an `em-dash-rate` warning; default 8. */
  maxEmDashesPer1000Words?: number
  /** A paragraph with more em-dashes than this gets an `em-dash-cluster` finding; default 2. */
  maxEmDashesPerParagraph?: number
  /** Below this sentence-length coefficient of variation the text gets a `sentence-burstiness` warning; default 0.35. */
  minBurstiness?: number
  /** The burstiness rule runs only on texts with at least this many sentences; default 8. */
  minSentencesForBurstiness?: number
  /** This many consecutive sentences of near-equal length make a `uniform-rhythm` finding; default 5. */
  uniformRunLength?: number
  /** This many consecutive paragraphs opening with the same word make a `repeated-paragraph-opener` finding; default 3. */
  paragraphOpenerRun?: number
  /** Most findings returned in one report; default 200. */
  maxFindings?: number
  /** Largest chapter file read, in bytes; default 4 MiB. */
  maxFileBytes?: number
  /** Most sibling chapters read for the repeated-opener comparison; default 500. */
  maxComparedChapters?: number
}

const positiveInteger = (fallback: number): z<number> => z.number().step(1).min(1).max(Number.MAX_SAFE_INTEGER).default(fallback)

/** Schemastery configuration of the prose lint plugin. */
export const Config: z<Config> = z.object({
  maxEmDashesPer1000Words: z.number().min(0).default(DEFAULT_THRESHOLDS.maxEmDashesPer1000Words),
  maxEmDashesPerParagraph: z.number().step(1).min(0).default(DEFAULT_THRESHOLDS.maxEmDashesPerParagraph),
  minBurstiness: z.number().min(0).default(DEFAULT_THRESHOLDS.minBurstiness),
  minSentencesForBurstiness: positiveInteger(DEFAULT_THRESHOLDS.minSentencesForBurstiness),
  uniformRunLength: z.number().step(1).min(2).default(DEFAULT_THRESHOLDS.uniformRunLength),
  paragraphOpenerRun: z.number().step(1).min(2).default(DEFAULT_THRESHOLDS.paragraphOpenerRun),
  maxFindings: positiveInteger(DEFAULT_THRESHOLDS.maxFindings),
  maxFileBytes: positiveInteger(4 * 1024 * 1024),
  maxComparedChapters: z.number().step(1).min(0).default(500),
})

/**
 * Register the `prose_lint` tool; disposing the plugin unregisters it.
 * @param ctx - plugin context with the tool registry, filesystem and working-directory services.
 * @param config - configuration after schemastery applied its defaults.
 */
export function apply(ctx: Context, config: Config): void {
  const resolved = config as Required<Config>
  ctx.tools.register(proseLintTool(ctx, {
    maxEmDashesPer1000Words: resolved.maxEmDashesPer1000Words,
    maxEmDashesPerParagraph: resolved.maxEmDashesPerParagraph,
    minBurstiness: resolved.minBurstiness,
    minSentencesForBurstiness: resolved.minSentencesForBurstiness,
    uniformRunLength: resolved.uniformRunLength,
    paragraphOpenerRun: resolved.paragraphOpenerRun,
    maxFindings: resolved.maxFindings,
  }, {
    maxFileBytes: resolved.maxFileBytes,
    maxComparedChapters: resolved.maxComparedChapters,
  }))
}
