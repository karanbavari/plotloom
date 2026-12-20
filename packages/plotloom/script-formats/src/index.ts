/**
 * Plotloom script formats: the Fountain and comic-script parsers and the model-facing `script_validate` tool.
 * The tool reads one script from the Session's working directory (or takes the text inline), parses it and
 * returns its structure summary and every format and pacing issue with its line number.
 * @module @plotloom/script-formats
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-fs'
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'
import type { ToolExecution } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'
import { parseComic } from './comic.ts'
import { parseFountain } from './fountain.ts'
import type { ScriptIssue } from './issues.ts'

export { parseComic, PANEL_TAGS } from './comic.ts'
export type { ComicBalloon, ComicDirection, ComicLayout, ComicMeta, ComicPage, ComicPanel, ComicScript, ComicStats } from './comic.ts'
export { parseFountain } from './fountain.ts'
export type { FountainScene, FountainScript, FountainSection, FountainStats } from './fountain.ts'
export type { IssueSeverity, ScriptIssue } from './issues.ts'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'plotloom-script-formats'

/** Services the tool needs: the registry, files and the Session's working directory. */
export const inject = ['tools', 'fs', 'workingDirectory']

/** Script syntaxes the tool validates. */
export type ScriptFormat = 'fountain' | 'comic'

/** Issues returned per call; the counts still cover every issue. */
const MAX_ISSUES = 60

/** Model-facing tool description. */
export const SCRIPT_VALIDATE_DESCRIPTION = 'Check a screenplay or comic script for format and pacing problems. '
  + 'Fountain screenplays (.fountain): scene headings, character cues, notes, episode numbering, scene and speech length. '
  + 'Comic and manga scripts (comic/*.md): page and panel numbering, panel descriptions, lettering load, panels per page, '
  + 'splash and reveal placement, reading direction. Returns a structure summary and each issue with its line. '
  + 'Run it after writing or editing a script and fix every error before showing the script to the author.'

/**
 * Pick the syntax from an explicit format or the file extension.
 * @param path - script path, when the script is a file.
 * @param format - explicit format from the call.
 * @returns the syntax to parse.
 */
export function resolveFormat(path: string | undefined, format: ScriptFormat | undefined): ScriptFormat {
  if (format !== undefined) return format
  if (path === undefined) throw new ToolArgsError(['format is required when text is given instead of path'])
  if (/\.(fountain|spmd)$/iu.test(path)) return 'fountain'
  if (/\.md$/iu.test(path)) return 'comic'
  throw new ToolArgsError([`cannot tell the format of ${path}; pass format "fountain" or "comic"`])
}

/** Output schema of `script_validate`. */
const REPORT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    format: { type: 'string', required: true },
    path: { type: 'string' },
    valid: { type: 'boolean', required: true },
    errors: { type: 'integer', required: true },
    warnings: { type: 'integer', required: true },
    summary: { type: 'json', required: true },
    issues: {
      type: 'array',
      required: true,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          severity: { type: 'string', required: true },
          code: { type: 'string', required: true },
          line: { type: 'integer', required: true },
          message: { type: 'string', required: true },
        },
      },
    },
    omittedIssues: { type: 'integer' },
  },
} as const

/** Fields of a report the renderer reads. */
export interface ReportView {
  format: string
  path?: string
  valid: boolean
  errors: number
  warnings: number
  summary: unknown
  issues: readonly { severity: string; code: string; line: number; message: string }[]
  omittedIssues?: number
}

/** Summary plus issues for one script, as plain JSON. */
export interface ValidationReport {
  format: ScriptFormat
  path?: string
  valid: boolean
  errors: number
  warnings: number
  summary: Record<string, string | number | number[] | string[] | Record<string, number>>
  issues: ScriptIssue[]
  /** Issues left out because of the per-call cap. */
  omittedIssues?: number
}

/**
 * Parse one script and build the tool's report.
 * @param format - the syntax to parse.
 * @param text - the script source.
 * @returns summary, counts and the capped issue list.
 */
export function validateScript(format: ScriptFormat, text: string): ValidationReport {
  let summary: ValidationReport['summary']
  let issues: ScriptIssue[]
  if (format === 'comic') {
    const script = parseComic(text)
    issues = script.issues
    summary = {
      layout: script.meta.layout,
      direction: script.meta.direction,
      pages: script.stats.pages,
      panels: script.stats.panels,
      panelsPerPage: script.pages.map(page => page.panels.length),
      balloons: script.stats.balloons,
      letteringWords: script.stats.letteringWords,
      speakers: script.stats.speakers,
      ...script.meta.title === undefined ? {} : { title: script.meta.title },
    }
  } else {
    const script = parseFountain(text)
    issues = script.issues
    summary = {
      scenes: script.stats.scenes,
      estimatedPages: script.stats.estimatedPages,
      dialogueBlocks: script.stats.dialogueBlocks,
      dialogueWords: script.stats.dialogueWords,
      actionWords: script.stats.actionWords,
      characters: script.stats.characters,
      sections: script.sections.map(section => `${'#'.repeat(section.depth)} ${section.title}`),
      ...script.title === undefined ? {} : { title: script.title },
    }
  }
  const errors = issues.filter(issue => issue.severity === 'error').length
  const report: ValidationReport = {
    format,
    valid: errors === 0,
    errors,
    warnings: issues.length - errors,
    summary,
    issues: issues.slice(0, MAX_ISSUES),
  }
  if (issues.length > MAX_ISSUES) report.omittedIssues = issues.length - MAX_ISSUES
  return report
}

/**
 * Render the report as the text the model reads.
 * @param report - the validation report.
 * @returns one line of verdict, the summary, then one line per issue.
 */
export function renderReport(report: ReportView): string {
  const head = `${report.path ?? `${report.format} script`}: ${report.valid ? 'valid' : 'invalid'}, ${report.errors} error(s), ${report.warnings} warning(s).`
  const lines = [head, `Summary: ${JSON.stringify(report.summary)}`]
  for (const issue of report.issues) lines.push(`line ${issue.line} ${issue.severity} [${issue.code}]: ${issue.message}`)
  if (report.omittedIssues !== undefined) lines.push(`${report.omittedIssues} more issue(s) not shown; fix these and run again.`)
  return lines.join('\n')
}

async function readScript(ctx: Context, path: string, exec: ToolExecution): Promise<{ text: string; displayPath: string }> {
  const cwd = exec.agent === undefined ? undefined : await ctx.workingDirectory.ensure(exec.agent, exec.signal)
  const target = await ctx.fs.resolve(path, { ...cwd === undefined ? {} : { cwd }, signal: exec.signal })
  return { text: await ctx.fs.readText(target, exec.signal), displayPath: target.displayPath }
}

/**
 * Register `script_validate`; disposing the plugin removes it.
 * @param ctx - plugin context with the tool registry, files and working directory.
 */
export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'script_validate',
    description: SCRIPT_VALIDATE_DESCRIPTION,
    parameters: {
      path: { type: 'string', description: 'Script file, relative to the project folder, for example scripts/ep-01.fountain or comic/issue-01.md.' },
      text: { type: 'string', description: 'Script text to check instead of a file; needs format.' },
      format: { type: 'string', enum: ['fountain', 'comic'], description: 'Script syntax. Omit for a file: .fountain is Fountain, .md is a comic script.' },
    },
    output: {
      schema: REPORT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderReport(value) }],
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const { path, text } = args
      if ((path === undefined) === (text === undefined)) throw new ToolArgsError(['give exactly one of path or text'])
      if (path !== undefined && path.trim().length === 0) throw new ToolArgsError(['path must be a non-empty string'])
      const format = resolveFormat(path, args.format === 'fountain' || args.format === 'comic' ? args.format : undefined)
      if (path === undefined) return validateScript(format, text ?? '')
      const file = await readScript(ctx, path, exec)
      return { ...validateScript(format, file.text), path: file.displayPath }
    },
    presentCall: args => ({
      card: 'generic',
      kind: 'read',
      title: args.path === undefined ? 'Check script' : `Check script ${args.path}`,
      ...args.path === undefined ? {} : { locations: [{ path: args.path }] },
    }),
  }))
}
