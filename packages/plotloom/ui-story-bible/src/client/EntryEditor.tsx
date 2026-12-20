/** Editable form of one bible entry: frontmatter fields, relationships, want and need, and body sections. */
import { useCallback, useId, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { Button, IconCloseOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { BibleEntry, BibleEntryInput, BibleKind } from '@plotloom/story-bible/types'
import { DraftError, draftFrom, inputFrom, KIND_SPECS, WANT_NEED_KEYS } from './forms.ts'
import type { EntryDraft, FieldSpec, RelationshipDraft } from './forms.ts'
import type {} from './locales-merge.ts'
import css from './StoryBible.module.css'

type T = PropsLocale<'storyBible'>['t']

/** What saving reports: the stored entry, or a message to show. */
export type SaveOutcome = { readonly ok: true; readonly entry: BibleEntry } | { readonly ok: false; readonly message: string }

/** Props of the entry form. */
export interface EntryEditorProps {
  readonly kind: BibleKind
  /** The entry to edit, or undefined for a new one. */
  readonly entry: BibleEntry | undefined
  readonly t: T
  /**
   * Store the form.
   * @param input - entry to write.
   * @returns the outcome.
   */
  readonly onSave: (input: BibleEntryInput) => Promise<SaveOutcome>
}

function FieldInput({ field, value, t, onChange }: {
  readonly field: FieldSpec
  readonly value: string
  readonly t: T
  readonly onChange: (key: string, value: string) => void
}) {
  const id = useId()
  const change = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>): void => {
    onChange(field.key, event.target.value)
  }
  return (
    <label className={css.field} htmlFor={id}>
      <span className={css.fieldLabel}>{t(field.label)}</span>
      {field.type === 'select'
        ? (
          <select id={id} className={css.input} value={value} onChange={change}>
            <option value="">{t('option.none')}</option>
            {field.options.map(option => <option key={option} value={option}>{option}</option>)}
            {value.length > 0 && !field.options.includes(value) && <option value={value}>{value}</option>}
          </select>
        )
        : field.type === 'list'
          ? <textarea id={id} className={css.input} rows={3} value={value} placeholder={t('editor.listHint')} onChange={change} />
          : <input id={id} className={css.input} inputMode={field.type === 'number' ? 'numeric' : undefined} value={value} onChange={change} />}
    </label>
  )
}

type RelationshipKey = keyof RelationshipDraft

function RelationshipRow({ row, index, t, onEdit, onRemove }: {
  readonly row: RelationshipDraft
  readonly index: number
  readonly t: T
  readonly onEdit: (index: number, key: RelationshipKey, value: string) => void
  readonly onRemove: (index: number) => void
}) {
  const remove = useCallback((): void => { onRemove(index) }, [onRemove, index])
  return (
    <div className={css.relRow}>
      <input className={css.input} aria-label={t('rel.with')} placeholder={t('rel.with')} value={row.with}
        onChange={(event) => { onEdit(index, 'with', event.target.value) }} />
      <input className={css.input} aria-label={t('rel.kind')} placeholder={t('rel.kind')} value={row.kind}
        onChange={(event) => { onEdit(index, 'kind', event.target.value) }} />
      <input className={css.input} aria-label={t('rel.note')} placeholder={t('rel.note')} value={row.note}
        onChange={(event) => { onEdit(index, 'note', event.target.value) }} />
      <Button variant="ghost" size="sm" aria-label={t('rel.remove')} icon={<IconCloseOutlineRegular size={14} />} onClick={remove} />
    </div>
  )
}

function RelationshipRows({ rows, t, onEdit, onRemove, onAdd }: {
  readonly rows: readonly RelationshipDraft[]
  readonly t: T
  readonly onEdit: (index: number, key: RelationshipKey, value: string) => void
  readonly onRemove: (index: number) => void
  readonly onAdd: () => void
}) {
  return (
    <fieldset className={css.group}>
      <legend className={css.groupTitle}>{t('field.relationships')}</legend>
      {rows.map((row, index) => (
        // Rows have no identity of their own; position is the identity while editing.
        <RelationshipRow key={index} row={row} index={index} t={t} onEdit={onEdit} onRemove={onRemove} />
      ))}
      <Button variant="outline" size="sm" onClick={onAdd}>{t('rel.add')}</Button>
    </fieldset>
  )
}

function SectionInput({ name, label, value, rows, onChange }: {
  /** Passed back to `onChange`, so one callback serves several inputs. */
  readonly name: string
  readonly label: string
  readonly value: string
  readonly rows: number
  readonly onChange: (name: string, value: string) => void
}) {
  const id = useId()
  return (
    <label className={css.field} htmlFor={id}>
      <span className={css.fieldLabel}>{label}</span>
      <textarea id={id} className={css.input} rows={rows} value={value} onChange={(event) => { onChange(name, event.target.value) }} />
    </label>
  )
}

type SaveStatus = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; path: string } | { kind: 'error'; message: string }

/**
 * Render the form of one entry. The parent keys this component by entry, so a new selection starts a fresh draft.
 * @param props - entry, kind, save action and translation.
 * @returns the form.
 */
export function EntryEditor({ kind, entry, t, onSave }: EntryEditorProps): ReactNode {
  const spec = KIND_SPECS[kind]
  const [draft, setDraft] = useState<EntryDraft>(() => draftFrom(kind, entry))
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<SaveStatus>({ kind: 'idle' })
  const update = useCallback((next: (current: EntryDraft) => EntryDraft): void => {
    setDraft(next)
    setDirty(true)
    setStatus({ kind: 'idle' })
  }, [])
  const setField = useCallback((key: string, value: string): void => {
    update(current => ({ ...current, fields: { ...current.fields, [key]: value } }))
  }, [update])
  const editRelationship = useCallback((index: number, key: RelationshipKey, value: string): void => {
    update(current => ({
      ...current,
      relationships: current.relationships.map((row, at) => (at === index ? { ...row, [key]: value } : row)),
    }))
  }, [update])
  const removeRelationship = useCallback((index: number): void => {
    update(current => ({ ...current, relationships: current.relationships.filter((_row, at) => at !== index) }))
  }, [update])
  const addRelationship = useCallback((): void => {
    update(current => ({ ...current, relationships: [...current.relationships, { with: '', kind: '', note: '', extra: {} }] }))
  }, [update])
  const setWantNeed = useCallback((key: string, value: string): void => {
    update(current => ({ ...current, wantNeed: { ...current.wantNeed, [key]: value } }))
  }, [update])
  const setSection = useCallback((heading: string, value: string): void => {
    update(current => ({ ...current, sections: { ...current.sections, [heading]: value } }))
  }, [update])
  const setOtherNotes = useCallback((_name: string, otherNotes: string): void => {
    update(current => ({ ...current, otherNotes }))
  }, [update])
  const setOtherFields = useCallback((_name: string, otherFields: string): void => {
    update(current => ({ ...current, otherFields }))
  }, [update])
  const discard = useCallback((): void => {
    setDraft(draftFrom(kind, entry))
    setDirty(false)
    setStatus({ kind: 'idle' })
  }, [kind, entry])
  const save = async (): Promise<void> => {
    let input: BibleEntryInput
    try {
      input = inputFrom(draft)
    } catch (error: unknown) {
      if (!(error instanceof DraftError)) throw error
      setStatus({ kind: 'error', message: t(error.key) })
      return
    }
    setStatus({ kind: 'saving' })
    const outcome = await onSave(input)
    if (!outcome.ok) {
      setStatus({ kind: 'error', message: outcome.message })
      return
    }
    setDraft(draftFrom(kind, outcome.entry))
    setDirty(false)
    setStatus({ kind: 'saved', path: outcome.entry.path })
  }
  const title = (draft.fields['name'] ?? '').trim() || (entry === undefined ? t('editor.newTitle') : entry.name)
  const [headFields, restFields] = [spec.fields.slice(0, 2), spec.fields.slice(2)]
  return (
    <form className={css.editor} onSubmit={(event) => { event.preventDefault(); void save() }}>
      <header className={css.editorHead}>
        <div className={css.editorTitleBlock}>
          <span className={css.kindTag}>{t(`kind.${kind}`)}</span>
          <h2 className={css.editorTitle}>{title}</h2>
          {entry !== undefined && <span className={css.path}>{entry.path}</span>}
        </div>
        <div className={css.editorActions}>
          {dirty && (
            <Button variant="ghost" size="sm" type="button" onClick={discard}>{t('editor.discard')}</Button>
          )}
          <Button variant="primary" size="sm" type="submit" disabled={status.kind === 'saving' || !dirty}>
            {status.kind === 'saving' ? t('editor.saving') : t('editor.save')}
          </Button>
        </div>
      </header>
      {status.kind === 'saved' && <p className={css.notice} role="status">{t('editor.saved', { path: status.path })}</p>}
      {status.kind === 'error' && <p className={css.error} role="alert">{t('editor.saveError', { message: status.message })}</p>}

      <section className={css.group} aria-label={t('editor.details')}>
        <div className={css.grid2}>
          {headFields.map(field => <FieldInput key={field.key} field={field} value={draft.fields[field.key] ?? ''} t={t} onChange={setField} />)}
        </div>
        <div className={css.grid3}>
          {restFields.map(field => <FieldInput key={field.key} field={field} value={draft.fields[field.key] ?? ''} t={t} onChange={setField} />)}
          {!draft.existing && (
            <label className={css.field}>
              <span className={css.fieldLabel}>{t('editor.slug')}</span>
              <input className={css.input} value={draft.slug} placeholder={t('editor.slugHint')}
                onChange={(event) => { const slug = event.target.value; update(current => ({ ...current, slug })) }} />
            </label>
          )}
        </div>
      </section>

      {spec.relationships && (
        <RelationshipRows rows={draft.relationships} t={t}
          onEdit={editRelationship} onRemove={removeRelationship} onAdd={addRelationship} />
      )}

      {spec.wantNeed && (
        <section className={css.group} aria-label={t('field.want')}>
          <div className={css.grid2}>
            {WANT_NEED_KEYS.map(key => (
              <SectionInput key={key} name={key} label={t(`field.${key}`)} rows={2} value={draft.wantNeed[key]} onChange={setWantNeed} />
            ))}
          </div>
        </section>
      )}

      <section className={css.group} aria-label={t('editor.notes')}>
        {spec.sections.map(section => (
          <SectionInput key={section.heading} name={section.heading} label={t(section.label)} rows={4}
            value={draft.sections[section.heading] ?? ''} onChange={setSection} />
        ))}
        <SectionInput name="otherNotes" label={t('editor.otherSections')} rows={4} value={draft.otherNotes} onChange={setOtherNotes} />
        <SectionInput name="otherFields" label={t('editor.otherFields')} rows={3} value={draft.otherFields} onChange={setOtherFields} />
      </section>
    </form>
  )
}
