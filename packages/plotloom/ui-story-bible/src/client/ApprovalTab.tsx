/** Right-Sidebar tab: the approval queue of the project the tab's Session works in. */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button, IconRefreshOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { BibleProposal, BibleProposalId } from '@plotloom/story-bible/types'
import type { StoryBibleApi } from './api.ts'
import { ProposalQueue } from './ProposalQueue.tsx'
import type { DecideOutcome } from './ProposalQueue.tsx'
import type {} from './locales-merge.ts'
import css from './StoryBible.module.css'

/** Injected share of the tab. */
export interface ApprovalTabInjected {
  readonly api: StoryBibleApi
  /** Milliseconds between queue reads while the tab is visible. */
  readonly pollMs: number
}

/** Tab props: the tab seat's share, injected actions and translation. */
export type ApprovalTabProps = PropsRuntime<'sidebar.right.pane.tab'> & InjectFace<ApprovalTabInjected> & PropsLocale<'storyBible'>

type QueueState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly proposals: readonly BibleProposal[] }
  | { readonly status: 'error'; readonly message: string }

/**
 * Render the queue for the tab's Session and reread it periodically while the tab is visible,
 * so proposals the model makes during a turn appear without a manual refresh.
 * @param props - Session, tab information, actions and translation.
 * @returns the tab body.
 */
export function ApprovalTab({ sessionId, useTabInfo, api, pollMs, t }: ApprovalTabProps): ReactNode {
  const { visible } = useTabInfo().tab
  const [state, setState] = useState<QueueState>({ status: 'loading' })
  const serial = useRef(0)
  const read = useCallback(async (): Promise<void> => {
    const mine = ++serial.current
    const result = await api.snapshot(sessionId)
    if (mine !== serial.current) return
    setState(result.ok ? { status: 'ready', proposals: result.value.proposals } : { status: 'error', message: result.message })
  }, [api, sessionId])
  useEffect(() => {
    if (!visible) return undefined
    void read()
    const timer = setInterval(() => { void read() }, pollMs)
    return () => { clearInterval(timer) }
  }, [pollMs, read, visible])
  const decide = useCallback(async (id: BibleProposalId, verb: 'approve' | 'reject'): Promise<DecideOutcome> => {
    const result = verb === 'approve' ? await api.approve(sessionId, id) : await api.reject(sessionId, id)
    if (!result.ok) return result
    await read()
    return { ok: true }
  }, [api, read, sessionId])
  const refresh = useCallback((): void => { void read() }, [read])
  return (
    <div className={css.tab}>
      <header className={css.tabHead}>
        <div>
          <h2 className={css.tabTitle}>{t('queue.title')}</h2>
          {state.status === 'ready' && state.proposals.length > 0 && (
            <span className={css.muted}>{t('queue.count', { count: state.proposals.length })}</span>
          )}
        </div>
        <Button variant="ghost" size="sm" aria-label={t('queue.refresh')} icon={<IconRefreshOutlineRegular size={16} />} onClick={refresh} />
      </header>
      {state.status === 'loading' && <p className={css.muted}>{t('queue.loading')}</p>}
      {state.status === 'error' && <p className={css.error} role="alert">{t('queue.error', { message: state.message })}</p>}
      {state.status === 'ready' && <ProposalQueue proposals={state.proposals} t={t} onDecide={decide} />}
    </div>
  )
}
