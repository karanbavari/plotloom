/**
 * Story Bible UI, browser entry. It mounts the `storyBible` Remote contribution of
 * `@plotloom/story-bible`, registers the Story Bible main panel with its sidebar row, and a
 * right-Sidebar page type that shows the approval queue of the on-screen Session's project.
 * The page addresses a project by a Session in it: the folder the author picks, else the folder of
 * the Session last shown in the conversation, else the most recently used folder.
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import storyBibleRemote from '@plotloom/story-bible/remote'
import type {} from '@plotloom/story-bible/remote'
import type { StoryBibleUiConfig } from '../types.ts'
import type { ProjectSessionRow, StoryBibleApi, StoryBibleResult } from './api.ts'
import { ApprovalTab } from './ApprovalTab.tsx'
import type { ApprovalTabInjected } from './ApprovalTab.tsx'
import { ApprovalIcon, StoryBibleIcon } from './icons.tsx'
import { en, hi, NS, zh } from './locales.ts'
import type {} from './locales-merge.ts'
import { StoryBiblePage } from './StoryBiblePage.tsx'
import type { StoryBiblePageInjected } from './StoryBiblePage.tsx'

export { projectsOf, pickProject } from './api.ts'
export type { ProjectSessionRow, StoryBibleApi, StoryBibleResult, StoryProject } from './api.ts'
export { draftFrom, inputFrom, splitSections, KIND_SPECS } from './forms.ts'
export type { EntryDraft } from './forms.ts'

const PANEL_ID = 'story-bible' as MainPanelId
/** Right-Sidebar identity of the approval queue page type. */
export const APPROVAL_TAB_ID = '@plotloom/ui-story-bible/approvals'
/** Tab kind of the approval queue page. */
export const APPROVAL_TAB_KIND = 'storyBibleApprovals'
const DEFAULT_POLL_MS = 4000

/** Required services: slots and dictionaries, the Remote, the Session list, and the right Sidebar. */
export const inject = ['slots', 'locale', 'remote', 'sessions', 'sidebarRightTabs', 'sidebarRight']

async function settle<T>(call: () => Promise<RemoteResult<T>>): Promise<StoryBibleResult<T>> {
  try {
    const result = await call()
    return result.ok ? { ok: true, value: result.value } : { ok: false, message: result.error.message }
  } catch (error: unknown) {
    // A rejected call leaves its outcome unknown; the page shows the message and offers a retry.
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
}

function rowsSource(ctx: ClientContext): HostObservable<readonly ProjectSessionRow[]> {
  let source: unknown
  let rows: readonly ProjectSessionRow[] = []
  return {
    getSnapshot: () => {
      const state = ctx.sessions.list.getSnapshot()
      if (state !== source) {
        source = state
        rows = state.ids.flatMap((id) => {
          const row = state.byId[id]
          return row === undefined ? [] : [{ id: row.id, cwd: row.cwd, parentId: row.parentId, updatedAt: row.updatedAt }]
        })
      }
      return rows
    },
    subscribe: listener => ctx.sessions.list.subscribe(listener),
  }
}

function lastSessionSource(ctx: ClientContext): HostObservable<SessionId | undefined> {
  let last = ctx.sidebarRight.mounted.getSnapshot()
  return {
    getSnapshot: () => {
      const mounted = ctx.sidebarRight.mounted.getSnapshot()
      if (mounted !== undefined) last = mounted
      return last
    },
    subscribe: listener => ctx.sidebarRight.mounted.subscribe(listener),
  }
}

/**
 * Register the Story Bible page, its sidebar row, and the approval-queue page type.
 * @param ctx - browser root context.
 * @param config - synced settings: the queue poll interval.
 * @returns when the Remote contribution is mounted; the page and the tab register once its namespace is ready.
 */
export async function apply(ctx: ClientContext, config: SyncedConfig<StoryBibleUiConfig>): Promise<void> {
  ctx.effect(() => ctx.locale.register(NS, { zh, en, hi }), 'ui-story-bible: dictionaries')
  await ctx.remote.$mount(storyBibleRemote)
  ctx.inject(['remote.storyBible'], (scope) => {
    const t = scope.locale.bind(NS)
    const api: StoryBibleApi = {
      snapshot: sessionId => settle(() => scope.remote.storyBible.snapshot(sessionId)),
      saveEntry: (sessionId, entry) => settle(() => scope.remote.storyBible.saveEntry(sessionId, entry)),
      saveCanon: (sessionId, canon) => settle(() => scope.remote.storyBible.saveCanon(sessionId, canon)),
      approve: (sessionId, id) => settle(() => scope.remote.storyBible.approve(sessionId, id)),
      reject: (sessionId, id) => settle(() => scope.remote.storyBible.reject(sessionId, id)),
    }
    const pageInjected: StoryBiblePageInjected = {
      hooks: { sessionRows: rowsSource(scope), lastSession: lastSessionSource(scope) },
      api,
    }
    scope.slots.inject('main', () => scope.slots.register({
      name: 'main',
      key: PANEL_ID,
      locale: NS,
      inject: () => pageInjected,
    }, StoryBiblePage))
    scope.slots.inject('sidebar.panellist', () => scope.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 5,
      locale: NS,
      label: () => t('panel'),
    }, StoryBibleIcon))

    scope.effect(() => scope.sidebarRightTabs.register({
      id: APPROVAL_TAB_ID,
      kind: APPROVAL_TAB_KIND,
      priority: 'builtin',
      title: () => t('queue.title'),
      guide: [{ id: 'approvals', order: 40, title: () => t('queue.title'), description: () => t('queue.description'), icon: ApprovalIcon }],
    }), 'ui-story-bible: approval tab type')
    scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register({
      name: 'sidebar.right.pane.tab',
      key: APPROVAL_TAB_ID,
      locale: NS,
      inject: (): ApprovalTabInjected => ({ api, pollMs: config.queuePollMs.get() ?? DEFAULT_POLL_MS }),
    }, ApprovalTab))
  })
}
