/**
 * The model-facing `prose_lint` tool: reads a chapter file (and its sibling chapters in a `manuscript/` folder)
 * or takes a passage, and returns the {@link ProseLintReport}.
 * @module @plotloom/prose-lint/tool
 */

import { basename, dirname } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { FsError } from '@deepseek-ai/dsh-fs'
import type { FsTarget } from '@deepseek-ai/dsh-fs'
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'
import type { GenericCallView, ToolDefinition, ToolExecution } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'
import { lintProse } from './lint.ts'
import type { ChapterText, ProseLanguage, ProseLintReport, ProseLintThresholds } from './types.ts'

/** Model-facing tool name. */
export const PROSE_LINT_TOOL_NAME = 'prose_lint'

/** Name of the folder whose Markdown files are compared as chapters of one manuscript. */
const MANUSCRIPT_DIR = 'manuscript'

/** File-reading bounds of the tool. */
export type ProseLintFileLimits = {
  /** Largest chapter file read, in bytes. */
  maxFileBytes: number
  /** Most sibling chapters read for the repeated-opener comparison. */
  maxComparedChapters: number
}

const LANGUAGE_NAME: { readonly [L in ProseLanguage]: string } = { en: 'English', hi: 'Hindi', hinglish: 'Hinglish' }

const DESCRIPTION = 'Check prose for mechanical machine-writing tells without calling a model: tiered stock phrases, '
  + 'the "not X but Y" contrast, em-dash rate, sentence-length variety, stock and repeated chapter openers, '
  + 'repeated paragraph openers, filter verbs and named emotions. Rule sets cover English, Hindi (Devanagari) and '
  + 'Hinglish. Pass `path` for a chapter file; a file inside manuscript/ is also compared with the other chapters '
  + 'there for repeated openers. Or pass `text` for a passage. Returns a 0-100 score, a verdict and findings with '
  + 'line, quoted span, rule and severity. Run it after drafting and after each revision, and rewrite only the '
  + 'flagged passages.'

/**
 * Render a report as compact model-facing text: the score line, metrics, then one line per finding. Each
 * phrase rule's guidance is printed once instead of on every finding.
 * @param report - the lint result.
 * @returns plain text.
 */
export function renderReport(report: ProseLintReport): string {
  const { metrics } = report
  const lines = [
    `Prose lint: score ${report.score}/100 (${report.verdict}), ${LANGUAGE_NAME[report.language]}, `
      + `${metrics.words} words, ${metrics.sentences} sentences, ${metrics.paragraphs} paragraphs.`,
    `Sentence-length variation ${metrics.burstiness} (mean ${metrics.meanSentenceWords} words); `
      + `em-dashes ${metrics.emDashesPer1000Words} per 1,000 words.`,
  ]
  if (report.findings.length === 0) {
    lines.push('No findings.')
    return lines.join('\n')
  }
  lines.push(`Findings by rule: ${Object.entries(report.counts).map(([rule, count]) => `${rule} ${count}`).join(', ')}.`, '')
  const guidance = new Map<string, string>()
  for (const finding of report.findings) {
    const lexical = finding.rule === 'banned-phrase' || finding.rule === 'filter-verb' || finding.rule === 'told-emotion'
    const head = `L${finding.line}:${finding.column} [${finding.severity}] ${finding.rule}: "${finding.span}"`
    if (lexical) guidance.set(`${finding.rule} (${finding.severity})`, finding.message)
    lines.push(lexical ? head : `${head} — ${finding.message}`)
  }
  if (report.truncated) lines.push(`(Only the first ${report.findings.length} findings are listed.)`)
  lines.push('', 'Guidance:', ...[...guidance].map(([key, message]) => `- ${key}: ${message}`))
  return lines.join('\n')
}

/**
 * Build the `prose_lint` tool definition.
 * @param ctx - plugin context supplying `ctx.fs` and `ctx.workingDirectory`.
 * @param thresholds - rule and scoring thresholds.
 * @param limits - file-reading bounds.
 * @returns the tool definition to register.
 */
export function proseLintTool(ctx: Context, thresholds: ProseLintThresholds, limits: ProseLintFileLimits): ToolDefinition {
  async function readChapter(target: FsTarget, exec: ToolExecution): Promise<string> {
    const info = await ctx.fs.stat(target, exec.signal)
    if (info === undefined) throw new FsError(`cannot lint "${target.displayPath}": not found`, 'FS_NOT_FOUND')
    if (info.type !== 'file') {
      throw new FsError(`cannot lint "${target.displayPath}": not a regular file`, 'FS_NOT_REGULAR_FILE')
    }
    if (info.size !== undefined && info.size > limits.maxFileBytes) {
      throw new FsError(`cannot lint "${target.displayPath}": larger than ${limits.maxFileBytes} bytes`, 'FS_TOO_LARGE')
    }
    return ctx.fs.readText(target, exec.signal)
  }

  async function siblingChapters(path: string, target: FsTarget, cwd: string | undefined, exec: ToolExecution): Promise<ChapterText[]> {
    const folder = await ctx.fs.resolve(dirname(path), { ...cwd === undefined ? {} : { cwd }, signal: exec.signal })
    if (basename(ctx.fs.processPath(folder)) !== MANUSCRIPT_DIR) return []
    const entries = (await ctx.fs.listDir(folder, exec.signal))
      .filter(entry => entry.type === 'file' && entry.name.endsWith('.md') && entry.target.targetKey !== target.targetKey)
      .filter(entry => entry.size === undefined || entry.size <= limits.maxFileBytes)
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, limits.maxComparedChapters)
    const chapters: ChapterText[] = []
    for (const entry of entries) {
      chapters.push({ name: entry.name, text: await ctx.fs.readText(entry.target, exec.signal) })
    }
    return chapters
  }

  return defineTool({
    name: PROSE_LINT_TOOL_NAME,
    description: DESCRIPTION,
    parameters: {
      path: { type: 'string', description: 'Chapter file to check, such as manuscript/ch-003.md. Give this or text.' },
      text: { type: 'string', description: 'Passage to check instead of a file. Give this or path.' },
      language: {
        type: 'string',
        enum: ['auto', 'en', 'hi', 'hinglish'],
        description: 'Rule set: en, hi (Devanagari Hindi) or hinglish (romanized Hindi with English). Default auto.',
      },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: renderReport(value as ProseLintReport) }],
    },
    isConcurrencySafe: () => true,
    async execute(args, exec): Promise<ProseLintReport> {
      const path = args.path?.trim() ?? ''
      const text = args.text ?? ''
      if ((path === '') === (text.trim() === '')) throw new ToolArgsError(['give exactly one of path or text'])
      const language = args.language ?? 'auto'
      if (path === '') return lintProse(text, { language, thresholds })
      const cwd = exec.agent === undefined ? undefined : await ctx.workingDirectory.ensure(exec.agent, exec.signal)
      const target = await ctx.fs.resolve(path, { ...cwd === undefined ? {} : { cwd }, signal: exec.signal })
      const chapter = await readChapter(target, exec)
      const otherChapters = await siblingChapters(path, target, cwd, exec)
      return lintProse(chapter, { language, thresholds, otherChapters })
    },
    presentCall(args): GenericCallView {
      const path = args.path?.trim() ?? ''
      return path === ''
        ? { card: 'generic', title: 'Lint prose passage', kind: 'read' }
        : { card: 'generic', title: `Lint prose ${path}`, kind: 'read', locations: [{ path }] }
    },
  })
}
