/** The prose_lint tool booted through the real Loader over a local manuscript folder. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Context } from '@deepseek-ai/cordis'
import Include from '@deepseek-ai/cordis-plugin-include'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import { brandString } from '@deepseek-ai/dsh-brand'
import LocalFileSystem from '@deepseek-ai/dsh-fs-local'
import type { ToolCallId } from '@deepseek-ai/dsh-llm/types'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { executeToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import type { ToolExecutionResult } from '@deepseek-ai/dsh-tools'
import WorkingDirectory from '@deepseek-ai/dsh-working-directory'
import { afterEach, describe, expect, it } from 'vitest'
import * as ProseLint from '../src/index.ts'
import type { ProseLintReport } from '../src/index.ts'
import { ENGLISH_CLEAN, ENGLISH_SLOP } from './fixtures.ts'

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
})

/**
 * Boot a cordis.yml with a local filesystem rooted at a fresh project folder and the prose lint plugin.
 * @param configLines - YAML lines nested under the plugin's `config:` key.
 * @returns the booted context and the project folder.
 */
async function boot(configLines: readonly string[] = []): Promise<{ ctx: Context; project: string }> {
  root = await mkdtemp(join(tmpdir(), 'plotloom-prose-lint-'))
  const project = join(root, 'project')
  await mkdir(join(project, 'manuscript'), { recursive: true })
  const configPath = join(root, 'cordis.yml')
  await writeFile(configPath, [
    "- name: '@deepseek-ai/dsh-system-prompt'",
    "- name: '@deepseek-ai/dsh-tools'",
    "- name: '@deepseek-ai/dsh-tool-registry-native'",
    "- name: '@deepseek-ai/dsh-session-data-persisted'",
    "- name: '@deepseek-ai/dsh-session-projection'",
    "- name: '@deepseek-ai/dsh-fs-local'",
    '  config:',
    `    cwd: ${JSON.stringify(project)}`,
    "- name: '@deepseek-ai/dsh-working-directory'",
    '  config:',
    `    defaultDirectory: ${JSON.stringify(project)}`,
    '- id: tool-prose-lint',
    "  name: '@plotloom/prose-lint'",
    ...configLines.length > 0 ? ['  config:', ...configLines] : [],
    '',
  ].join('\n'))
  const ctx = new Context()
  context = ctx
  ctx.baseUrl = pathToFileURL(root).href + '/'
  await ctx.plugin(Loader)
  ctx.loader.builtins.include = Include
  const modules = new Map<string, unknown>([
    ['@deepseek-ai/dsh-system-prompt', SystemPrompt],
    ['@deepseek-ai/dsh-tools', ToolRuntime],
    ['@deepseek-ai/dsh-tool-registry-native', NativeToolRegistry],
    ['@deepseek-ai/dsh-session-data-persisted', PersistedSessionDataService],
    ['@deepseek-ai/dsh-session-projection', SessionProjectionRegistry],
    ['@deepseek-ai/dsh-fs-local', LocalFileSystem],
    ['@deepseek-ai/dsh-working-directory', WorkingDirectory],
    ['@plotloom/prose-lint', ProseLint],
  ])
  ctx.loader.internal = {
    version: 'v2',
    async import(specifier: string) {
      if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
      return modules.get(specifier)
    },
  } as never
  await ctx.loader.create({ name: 'cordis:include', config: { path: pathToFileURL(configPath).href } })
  await ctx.loader.await()
  for (const entry of ctx.loader.entries()) await entry.fiber?.await()
  return { ctx, project }
}

async function call(ctx: Context, args: Record<string, string>): Promise<ToolExecutionResult> {
  return executeToolFixture(ctx, {
    signal: new AbortController().signal,
    callId: brandString<ToolCallId>('lint'),
    name: 'prose_lint',
    arguments: args,
  })
}

function text(result: ToolExecutionResult): string {
  return result.content.map(block => block.type === 'text' ? block.text : '').join('')
}

describe('prose_lint through the real Loader', () => {
  it('lints a chapter file and compares its opener with the other chapters', async () => {
    const { ctx, project } = await boot()
    await writeFile(join(project, 'manuscript/ch-001.md'), '# Chapter 1\n\nThe rain fell all night on the tin roofs.\n')
    await writeFile(join(project, 'manuscript/ch-002.md'), ENGLISH_SLOP)
    await writeFile(join(project, 'manuscript/notes.txt'), 'The rain fell. Not a chapter.')
    const result = await call(ctx, { path: 'manuscript/ch-002.md' })
    expect(result.isError).toBe(false)
    const report = result.value as ProseLintReport
    expect(report.language).toBe('en')
    expect(report.verdict).toBe('heavy-revision')
    expect(report.findings.filter(finding => finding.rule === 'repeated-chapter-opener')).toEqual([
      expect.objectContaining({ line: 3, severity: 'warning', message: 'Opens with the same words ("the rain fell") as ch-001.md; vary how chapters begin.' }),
    ])
    const rendered = text(result)
    expect(rendered).toMatch(/^Prose lint: score \d+\/100 \(heavy-revision\), English, 100 words/u)
    expect(rendered).toContain('L5:15 [error] banned-phrase: "a testament to"')
    expect(rendered).toContain('\nGuidance:\n')
    expect(rendered).toContain('\n- banned-phrase (error): Stock machine phrase;')
  }, 30_000)

  it('lints a passage given as text, without reading files', async () => {
    const { ctx } = await boot()
    const result = await call(ctx, { text: ENGLISH_CLEAN, language: 'en' })
    expect(result.isError).toBe(false)
    expect(result.value).toMatchObject({ language: 'en', verdict: 'clean', score: 100 })
    expect(text(result)).toContain('No findings.')
  }, 30_000)

  it('does not compare files outside a manuscript folder', async () => {
    const { ctx, project } = await boot()
    await writeFile(join(project, 'a.md'), 'The rain fell all night.')
    await writeFile(join(project, 'b.md'), 'The rain fell again.')
    const report = (await call(ctx, { path: 'b.md' })).value as ProseLintReport
    expect(report.counts['repeated-chapter-opener']).toBeUndefined()
  }, 30_000)

  it('rejects both or neither of path and text', async () => {
    const { ctx } = await boot()
    for (const args of [{}, { path: 'manuscript/ch-001.md', text: 'Hello.' }]) {
      const result = await call(ctx, args)
      expect(result.isError).toBe(true)
      expect(result.error?.info).toEqual({ name: 'ToolArgsError', code: 'INVALID_ARGS' })
      expect(text(result)).toContain('give exactly one of path or text')
    }
  }, 30_000)

  it('reports a missing chapter as a coded filesystem failure', async () => {
    const { ctx } = await boot()
    const result = await call(ctx, { path: 'manuscript/ch-404.md' })
    expect(result.isError).toBe(true)
    expect(result.error?.info).toEqual({ name: 'FsError', code: 'FS_NOT_FOUND' })
  }, 30_000)

  it('applies cordis.yml thresholds and file bounds', async () => {
    const { ctx, project } = await boot(['    maxFindings: 2', '    maxFileBytes: 64'])
    const passage = (await call(ctx, { text: ENGLISH_SLOP })).value as ProseLintReport
    expect(passage.findings).toHaveLength(2)
    expect(passage.truncated).toBe(true)
    await writeFile(join(project, 'manuscript/ch-001.md'), ENGLISH_SLOP)
    const file = await call(ctx, { path: 'manuscript/ch-001.md' })
    expect(file.error?.info).toEqual({ name: 'FsError', code: 'FS_TOO_LARGE' })
  }, 30_000)

  it('unregisters the tool when the plugin entry is disposed', async () => {
    const { ctx } = await boot()
    expect(ctx.tools.getAll().map(tool => tool.name)).toContain('prose_lint')
    const entry = [...ctx.loader.entries()].find(candidate => candidate.options.name === '@plotloom/prose-lint')
    await entry?.fiber?.dispose()
    expect(ctx.tools.getAll().map(tool => tool.name)).not.toContain('prose_lint')
  }, 30_000)
})
