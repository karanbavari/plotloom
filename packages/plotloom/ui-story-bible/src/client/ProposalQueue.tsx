/** Pending bible-update proposals with Approve and Reject, shared by the page and the right-Sidebar tab. */
import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { BibleProposal, BibleProposalId } from '@plotloom/story-bible/types'
import type {} from './locales-merge.ts'
import css from './StoryBible.module.css'

type T = PropsLocale<'storyBible'>['t']

/** What a decision call reports: nothing on success, else the message to show. */
export type DecideOutcome = { readonly ok: true } | { readonly ok: false; readonly message: string }

/** Props of the queue list. */
export interface ProposalQueueProps {
  readonly proposals: readonly BibleProposal[]
  readonly t: T
  /**
   * Approve or reject one proposal.
   * @param id - proposal id.
   * @param verb - the author's decision.
   * @returns the outcome; the caller refreshes the list on success.
   */
  readonly onDecide: (id: BibleProposalId, verb: 'approve' | 'reject') => Promise<DecideOutcome>
}

function valueText(value: JsonValue): string {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

function ProposalCard({ proposal, t, onDecide }: { readonly proposal: BibleProposal; readonly t: T; readonly onDecide: ProposalQueueProps['onDecide'] }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const decide = useCallback(async (verb: 'approve' | 'reject'): Promise<void> => {
    setBusy(true)
    setError(undefined)
    const outcome = await onDecide(proposal.id, verb)
    if (!outcome.ok) {
      setError(outcome.message)
      setBusy(false)
    }
  }, [onDecide, proposal.id])
  const approve = useCallback((): void => { void decide('approve') }, [decide])
  const reject = useCallback((): void => { void decide('reject') }, [decide])
  const { change } = proposal
  return (
    <li className={css.proposal}>
      <div className={css.proposalHead}>
        <span className={css.proposalTarget}>
          {change.target === 'canon' ? t('queue.canon') : t('queue.entry', { kind: t(`kind.${change.kind}`), slug: change.slug })}
        </span>
        {proposal.chapter !== null && <span className={css.chip}>{t('queue.chapter', { chapter: proposal.chapter })}</span>}
      </div>
      <p className={css.proposalReason}>{proposal.reason}</p>
      {change.target === 'canon'
        ? <p className={css.proposalFact}>{change.fact}</p>
        : (
          <dl className={css.proposalChanges}>
            {Object.entries(change.set).map(([key, value]) => (
              <div key={key} className={css.proposalRow}>
                <dt>{key}</dt>
                <dd>{value === null ? <em>{t('queue.remove')}</em> : valueText(value)}</dd>
              </div>
            ))}
            {change.append !== null && (
              <div className={css.proposalRow}>
                <dt>{t('queue.append')}</dt>
                <dd className={css.preWrap}>{change.append}</dd>
              </div>
            )}
          </dl>
        )}
      {proposal.evidence.length > 0 && (
        <blockquote className={css.evidence} aria-label={t('queue.evidence')}>{proposal.evidence}</blockquote>
      )}
      {error !== undefined && <p className={css.error} role="alert">{t('queue.decideError', { message: error })}</p>}
      <div className={css.proposalActions}>
        <Button variant="primary" size="sm" disabled={busy} onClick={approve}>
          {busy ? t('queue.deciding') : t('queue.approve')}
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={reject}>
          {t('queue.reject')}
        </Button>
      </div>
    </li>
  )
}

/**
 * Render the pending proposals, oldest first.
 * @param props - proposals, decision action and translation.
 * @returns the list, or the empty notice.
 */
export function ProposalQueue({ proposals, t, onDecide }: ProposalQueueProps): ReactNode {
  if (proposals.length === 0) return <p className={css.muted}>{t('queue.empty')}</p>
  return (
    <ul className={css.proposals}>
      {proposals.map(proposal => <ProposalCard key={proposal.id} proposal={proposal} t={t} onDecide={onDecide} />)}
    </ul>
  )
}
