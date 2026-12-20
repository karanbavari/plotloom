import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { ToolCallId } from '@deepseek-ai/dsh-llm/types'
import type { SessionId } from '@deepseek-ai/dsh-session'
import { executeToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as tools from '../src/tools.ts'

let root: string
let ctx: Context
let calls = 0
const agent = { id: brandString<SessionId>('session-1') } as Agent

async function put(path: string, text: string): Promise<void> {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), text, 'utf8')
}

async function call(name: string, args: Record<string, unknown>) {
  return await executeToolFixture(ctx, {
    signal: new AbortController().signal,
    callId: brandString<ToolCallId>(`call-${++calls}`),
    name,
    arguments: args,
    agent,
  })
}

function text(result: { content: readonly { type: string; text?: string }[] }): string {
  return result.content.flatMap(block => block.type === 'text' && block.text !== undefined ? [block.text] : []).join('')
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'plotloom-tools-'))
  await put('bible/characters/meera.md', '---\nname: Meera Rathore\naliases: [Meeru]\n---\nBody.\n')
  await put('bible/locations/haveli.md', '---\nname: Purani Haveli\naliases: [haveli]\n---\n')
  await put('plot/outline.yml', 'acts:\n  - id: act-1\n    title: Setup\n    chapters:\n      - id: ch-001\n        beats: [Meeru reaches the haveli]\n        status: planned\n')
  ctx = new Context()
  await ctx.plugin(PersistedSessionDataService)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(NativeToolRegistry)
  const workingDirectory = { ensure: (subject: Agent) => Promise.resolve(subject === agent ? root : '/nowhere') }
  ctx.provide('workingDirectory', workingDirectory as never)
  await ctx.plugin(tools)
})

afterEach(async () => {
  await ctx.fiber.dispose()
  await rm(root, { recursive: true, force: true })
})

describe('story bible tools', () => {
  it('registers the seven tools', () => {
    const names = ctx.tools.getAll().map(schema => schema.name)
    expect(names).toEqual(expect.arrayContaining([
      'bible_get', 'bible_search', 'bible_propose_update', 'outline_get', 'outline_set_status', 'thread_add', 'thread_resolve',
    ]))
  })

  it('reads an entry by alias and searches a passage', async () => {
    const got = await call('bible_get', { name: 'Meeru' })
    expect(got.isError).toBe(false)
    expect(got.value).toMatchObject({ slug: 'meera', name: 'Meera Rathore', body: 'Body.\n' })
    const found = await call('bible_search', { query: 'Meeru reaches the haveli' })
    expect((found.value as { slug: string }[]).map(hit => hit.slug).sort()).toEqual(['haveli', 'meera'])
    const missing = await call('bible_get', { name: 'Nobody' })
    expect(missing.isError).toBe(true)
  })

  it('queues a proposal and leaves the bible untouched', async () => {
    const result = await call('bible_propose_update', {
      target: 'character', slug: 'meera', fields: { scar: 'left wrist' }, reason: 'Chapter 1 shows it', evidence: 'the scar', chapter: 'ch-001',
    })
    expect(result.isError).toBe(false)
    expect(text(result)).toContain('waiting for the author')
    expect(await readFile(join(root, 'bible/characters/meera.md'), 'utf8')).not.toContain('scar')
    expect(await readdir(join(root, '.plotloom/proposals'))).toHaveLength(1)
    const empty = await call('bible_propose_update', { target: 'character', slug: 'meera', reason: 'nothing' })
    expect(empty.isError).toBe(true)
  })

  it('reads and updates the outline and threads', async () => {
    const chapter = await call('outline_get', { chapter: 'ch-001' })
    expect(chapter.value).toMatchObject({ chapter: { id: 'ch-001', beats: ['Meeru reaches the haveli'] } })
    const status = await call('outline_set_status', { chapter: 'ch-001', status: 'drafted' })
    expect(text(status)).toBe('ch-001: planned → drafted.')
    const added = await call('thread_add', { setup: 'A locked trunk', payoff: 'The will', setup_chapter: 'ch-001' })
    expect(added.value).toMatchObject({ id: 'thread-1', status: 'open' })
    const paid = await call('thread_resolve', { id: 'thread-1', payoff_chapter: 'ch-002' })
    expect(paid.value).toMatchObject({ status: 'paid', payoffChapter: 'ch-002' })
  })
})
