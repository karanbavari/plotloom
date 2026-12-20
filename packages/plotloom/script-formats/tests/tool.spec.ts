/** The script_validate tool against the real local filesystem, through the tool execution pipeline. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { provideWorkingDirectoryFixture } from '@deepseek-ai/dsh-agent-loop-testkit'
import { brandString } from '@deepseek-ai/dsh-brand'
import { LocalFileSystem } from '@deepseek-ai/dsh-fs-local'
import type { ToolCallId } from '@deepseek-ai/dsh-llm'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { executeToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { afterEach, beforeEach, expect, it } from 'vitest'
import * as ScriptFormats from '../src/index.ts'

let dir: string
let ctx: Context
let fiber: Awaited<ReturnType<Context['plugin']>>
let callCounter = 0

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'plotloom-script-formats-'))
  ctx = new Context()
  provideWorkingDirectoryFixture(ctx)
  await ctx.plugin(PersistedSessionDataService)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(NativeToolRegistry)
  await ctx.plugin(LocalFileSystem, { cwd: dir })
  fiber = await ctx.plugin(ScriptFormats)
})

afterEach(async () => {
  await ctx.fiber.dispose()
  await rm(dir, { recursive: true, force: true })
})

function call(args: unknown) {
  const session = { header: { cwd: dir } }
  return executeToolFixture(ctx, {
    signal: new AbortController().signal,
    callId: brandString<ToolCallId>(`call-${++callCounter}`),
    name: 'script_validate',
    arguments: args,
    agent: { session } as never,
  })
}

function text(result: { content: { type: string; text?: string }[] }): string {
  return result.content.filter(block => block.type === 'text').map(block => block.text).join('')
}

it('validates a comic script file from the project folder and reports issues by line', async () => {
  await mkdir(join(dir, 'comic'))
  await writeFile(join(dir, 'comic', 'issue-01.md'), '---\ndirection: rtl\n---\n## Page 1\n### Panel 1\nA rooftop at dusk.\nMEERA: Look.\n### Panel 3\n')
  const result = await call({ path: 'comic/issue-01.md' })
  expect(result.isError).toBe(false)
  expect(result.value).toMatchObject({
    format: 'comic',
    valid: false,
    errors: 2,
    warnings: 0,
    summary: { direction: 'rtl', pages: 1, panels: 2, panelsPerPage: [2], speakers: { MEERA: 1 } },
    issues: [
      { severity: 'error', code: 'panel-number', line: 8 },
      { severity: 'error', code: 'panel-description', line: 8 },
    ],
  })
  expect(text(result)).toContain('comic/issue-01.md: invalid, 2 error(s), 0 warning(s).')
  expect(text(result)).toContain('line 8 error [panel-number]: Expected panel 2 on page 1, found panel 3.')
})

it('picks Fountain from the extension and accepts inline text with an explicit format', async () => {
  await mkdir(join(dir, 'scripts'))
  await writeFile(join(dir, 'scripts', 'ep-01.fountain'), 'Title: Gali\n\nINT. CHAI STALL - NIGHT\n\nRAVI\nWe are closed.\n')
  expect((await call({ path: 'scripts/ep-01.fountain' })).value).toMatchObject({
    format: 'fountain', valid: true, summary: { title: 'Gali', scenes: 1, characters: { RAVI: 1 } }, issues: [],
  })
  expect((await call({ text: '## Page 1\n### Panel 1\nA.\n', format: 'comic' })).value).toMatchObject({ format: 'comic', valid: true })
})

it.each([
  [{}, 'give exactly one of path or text'],
  [{ path: 'a.md', text: 'x' }, 'give exactly one of path or text'],
  [{ text: 'x' }, 'format is required when text is given instead of path'],
  [{ path: 'notes.txt' }, 'cannot tell the format of notes.txt'],
])('rejects invalid arguments %j', async (args, message) => {
  const result = await call(args)
  expect(result.isError).toBe(true)
  expect(text(result)).toContain(message)
})

it('fails with the filesystem error for a missing file', async () => {
  const result = await call({ path: 'comic/missing.md' })
  expect(result.isError).toBe(true)
  expect(result.error).toMatchObject({ info: { code: 'FS_NOT_FOUND' } })
})

it('withdraws its single registration on disposal', async () => {
  expect(ctx.tools.get('script_validate')?.presentCall?.({ path: 'comic/a.md' })).toMatchObject({ card: 'generic', title: 'Check script comic/a.md' })
  await fiber.dispose()
  expect(ctx.tools.get('script_validate')).toBeUndefined()
})
