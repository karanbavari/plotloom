/** The Story Bible main panel: one project's entries by kind, the canon, and the approval queue. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button, IconPlusOutlineRegular, IconRefreshOutlineRegular, SegmentedTabs } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SegmentedTab } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { BibleEntry, BibleKind, StoryBibleSnapshot } from '@plotloom/story-bible/types'
import { pickProject, projectsOf } from './api.ts'
import type { ProjectSessionRow, StoryBibleApi } from './api.ts'
import { EntryEditor } from './EntryEditor.tsx'
import type { SaveOutcome } from './EntryEditor.tsx'
import { matchesFilter } from './filter.ts'
import { ProposalQueue } from './ProposalQueue.tsx'
import type { DecideOutcome } from './ProposalQueue.tsx'
import type {} from './locales-merge.ts'
import css from './StoryBible.module.css'

type T = PropsLocale<'storyBible'>['t']

/** Session rows and the last conversation Session, as the page reads them. */
export type StoryBibleSources = {
  /** Top-level Session rows with their folders. */
  readonly sessionRows: HostObservable<readonly ProjectSessionRow[]>
  /** The Session last shown in the conversation, if any. */
  readonly lastSession: HostObservable<SessionId | undefined>
}

/** Injected share of the page. */
export interface StoryBiblePageInjected {
  readonly hooks: StoryBibleSources
  readonly api: StoryBibleApi
}

/** Page props: root panel share, injected sources and actions, and translation. */
export type StoryBiblePageProps = PropsRuntime<'main'> & InjectFace<StoryBiblePageInjected> & PropsLocale<'storyBible'>

type Section = BibleKind | 'canon' | 'approvals'

type Load =
  | { readonly status: 'loading'; readonly snapshot: StoryBibleSnapshot | undefined }
  | { readonly status: 'ready'; readonly snapshot: StoryBibleSnapshot }
  | { readonly status: 'error'; readonly snapshot: StoryBibleSnapshot | undefined; readonly message: string }

function sameRows(a: readonly ProjectSessionRow[], b: readonly ProjectSessionRow[]): boolean {
  return a === b
}

function EntryList({ entries, selected, filter, t, onSelect }: {
  readonly entries: readonly BibleEntry[]
  readonly selected: string | undefined
  readonly filter: string
  readonly t: T
  readonly onSelect: (slug: string) => void
}) {
  const shown = entries.filter(entry => matchesFilter(entry, filter))
  if (entries.length === 0) return <p className={css.muted}>{t('list.empty')}</p>
  if (shown.length === 0) return <p className={css.muted}>{t('list.noMatch', { query: filter })}</p>
  return (
    <ul className={css.entryList} aria-label={t('list.aria')}>
      {shown.map(entry => (
        <li key={entry.slug}>
          <button type="button" className={css.entryRow} aria-current={entry.slug === selected ? 'true' : undefined}
            onClick={() => { onSelect(entry.slug) }}>
            <span className={css.entryName}>{entry.name}</span>
            {entry.aliases.length > 0 && <span className={css.entryAliases}>{entry.aliases.join(' · ')}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

function CanonEditor({ canon, t, onSave }: {
  readonly canon: string
  readonly t: T
  readonly onSave: (canon: string) => Promise<string | undefined>
}) {
  // The draft remembers the stored canon it started from; a new stored canon replaces the draft.
  const [draft, setDraft] = useState({ base: canon, text: canon })
  const text = draft.base === canon ? draft.text : canon
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | undefined>()
  const save = useCallback((): void => {
    setState('saving')
    setError(undefined)
    void onSave(text).then((message) => {
      setError(message)
      setState(message === undefined ? 'saved' : 'idle')
    })
  }, [onSave, text])
  return (
    <section className={css.canon}>
      <p className={css.muted}>{t('canon.hint')}</p>
      <textarea className={css.canonText} aria-label={t('tab.canon')} value={text} rows={18}
        onChange={(event) => { setDraft({ base: canon, text: event.target.value }); setState('idle') }} />
      {error !== undefined && <p className={css.error} role="alert">{t('editor.saveError', { message: error })}</p>}
      {state === 'saved' && <p className={css.notice} role="status">{t('canon.saved')}</p>}
      <div className={css.editorActions}>
        <Button variant="primary" size="sm" disabled={state === 'saving' || text === canon} onClick={save}>
          {state === 'saving' ? t('editor.saving') : t('canon.save')}
        </Button>
      </div>
    </section>
  )
}

/**
 * Render the Story Bible of the chosen project.
 * @param props - panel share, Session sources, Story Bible actions and translation.
 * @returns the page.
 */
export function StoryBiblePage({ useSessionRows, useLastSession, api, t }: StoryBiblePageProps): ReactNode {
  const rows = useSessionRows(value => value, sameRows)
  const lastSession = useLastSession(value => value)
  const projects = useMemo(() => projectsOf(rows), [rows])
  const lastCwd = rows.find(row => row.id === lastSession)?.cwd
  const [chosenCwd, setChosenCwd] = useState<string | undefined>()
  const project = pickProject(projects, chosenCwd, lastCwd)
  const sessionId = project?.sessionId
  const [load, setLoad] = useState<Load>({ status: 'loading', snapshot: undefined })
  const [section, setSection] = useState<Section>('characters')
  const [selected, setSelected] = useState<string | undefined>()
  const [filter, setFilter] = useState('')
  const request = useRef(0)

  const refresh = useCallback(async (): Promise<void> => {
    if (sessionId === undefined) return
    const serial = ++request.current
    setLoad(current => ({ status: 'loading', snapshot: current.snapshot }))
    const result = await api.snapshot(sessionId)
    if (serial !== request.current) return
    setLoad(current => result.ok
      ? { status: 'ready', snapshot: result.value }
      : { status: 'error', snapshot: current.snapshot, message: result.message })
  }, [api, sessionId])

  useEffect(() => {
    setLoad({ status: 'loading', snapshot: undefined })
    setSelected(undefined)
    void refresh()
  }, [refresh])

  const snapshot = load.snapshot
  const entries = useMemo(() => (snapshot?.entries ?? []).filter(entry => entry.kind === section), [snapshot, section])
  const selectedEntry = entries.find(entry => entry.slug === selected)

  const saveEntry = useCallback(async (input: Parameters<StoryBibleApi['saveEntry']>[1]): Promise<SaveOutcome> => {
    if (sessionId === undefined) return { ok: false, message: t('page.noProject') }
    const result = await api.saveEntry(sessionId, input)
    if (!result.ok) return result
    setSelected(result.value.slug)
    void refresh()
    return { ok: true, entry: result.value }
  }, [api, refresh, sessionId, t])

  const saveCanon = useCallback(async (canon: string): Promise<string | undefined> => {
    if (sessionId === undefined) return t('page.noProject')
    const result = await api.saveCanon(sessionId, canon)
    if (!result.ok) return result.message
    void refresh()
    return undefined
  }, [api, refresh, sessionId, t])

  const decide = useCallback(async (id: Parameters<StoryBibleApi['approve']>[1], verb: 'approve' | 'reject'): Promise<DecideOutcome> => {
    if (sessionId === undefined) return { ok: false, message: t('page.noProject') }
    const result = verb === 'approve' ? await api.approve(sessionId, id) : await api.reject(sessionId, id)
    if (!result.ok) return result
    await refresh()
    return { ok: true }
  }, [api, refresh, sessionId, t])

  const reload = useCallback((): void => { void refresh() }, [refresh])
  const openSection = useCallback((value: Section): void => {
    setSection(value)
    setSelected(undefined)
    setFilter('')
  }, [])
  const startNew = useCallback((): void => { setSelected('') }, [])

  const pending = snapshot?.proposals.length ?? 0
  const kindTab = (kind: BibleKind): SegmentedTab<Section> => ({
    value: kind,
    label: <>{t(`tab.${kind}`)} <span className={css.count}>{snapshot?.entries.filter(entry => entry.kind === kind).length ?? 0}</span></>,
    id: `story-bible-tab-${kind}`,
    panelId: 'story-bible-panel',
  })
  const tabs: readonly [SegmentedTab<Section>, ...SegmentedTab<Section>[]] = [
    kindTab('characters'), kindTab('locations'), kindTab('factions'), kindTab('items'),
    { value: 'canon', label: t('tab.canon'), id: 'story-bible-tab-canon', panelId: 'story-bible-panel' },
    {
      value: 'approvals',
      label: <>{t('tab.approvals')} {pending > 0 && <span className={css.badge}>{pending}</span>}</>,
      id: 'story-bible-tab-approvals',
      panelId: 'story-bible-panel',
    },
  ]

  if (project === undefined) {
    return (
      <div className={css.page}>
        <div className={css.pageContent}>
          <h1 className={css.pageTitle}>{t('page.title')}</h1>
          <p className={css.muted}>{t('page.noProject')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className={css.page}>
      <div className={css.pageContent}>
        <header className={css.pageHeading}>
          <div>
            <h1 className={css.pageTitle}>{t('page.title')}</h1>
            <p className={css.pageSubtitle}>{t('page.subtitle', { project: project.label })}</p>
          </div>
          <div className={css.headingActions}>
            {projects.length > 1 && (
              <label className={css.projectPicker}>
                <span className={css.fieldLabel}>{t('page.project')}</span>
                <select className={css.input} value={project.cwd} onChange={(event) => { setChosenCwd(event.target.value) }}>
                  {projects.map(item => <option key={item.cwd} value={item.cwd}>{item.label}</option>)}
                </select>
              </label>
            )}
            <Button variant="outline" size="sm" icon={<IconRefreshOutlineRegular size={16} />} onClick={reload}>
              {t('page.refresh')}
            </Button>
          </div>
        </header>

        <SegmentedTabs items={tabs} value={section} label={t('tab.label')} onChange={openSection} />

        {load.status === 'error' && (
          <div className={css.error} role="alert">
            {t('page.loadError', { message: load.message })}
            {' '}
            <Button variant="ghost" size="sm" onClick={reload}>{t('page.retry')}</Button>
          </div>
        )}
        {snapshot !== undefined && snapshot.problems.length > 0 && (
          <details className={css.problems}>
            <summary>{t('page.problems')} ({snapshot.problems.length})</summary>
            <ul>{snapshot.problems.map(problem => <li key={problem.path}><code>{problem.path}</code>: {problem.message}</li>)}</ul>
          </details>
        )}

        <div id="story-bible-panel" role="tabpanel" className={css.panel}>
          {snapshot === undefined
            ? <p className={css.muted}>{t('page.loading')}</p>
            : section === 'canon'
              ? <CanonEditor canon={snapshot.canon} t={t} onSave={saveCanon} />
              : section === 'approvals'
                ? <ProposalQueue proposals={snapshot.proposals} t={t} onDecide={decide} />
                : (
                  <div className={css.split}>
                    <aside className={css.listPane}>
                      <div className={css.listTools}>
                        <input className={css.input} type="search" value={filter} placeholder={t('list.search')} aria-label={t('list.search')}
                          onChange={(event) => { setFilter(event.target.value) }} />
                        <Button variant="primary" size="sm" icon={<IconPlusOutlineRegular size={16} />} onClick={startNew}>
                          {t('list.new')}
                        </Button>
                      </div>
                      <EntryList entries={entries} selected={selected} filter={filter} t={t} onSelect={setSelected} />
                    </aside>
                    <div className={css.editorPane}>
                      {selected === undefined
                        ? <p className={css.muted}>{t('editor.empty')}</p>
                        : <EntryEditor key={`${section}/${selected}/${selectedEntry?.path ?? 'new'}`} kind={section} entry={selectedEntry} t={t} onSave={saveEntry} />}
                    </div>
                  </div>
                )}
        </div>
      </div>
    </div>
  )
}
