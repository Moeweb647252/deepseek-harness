import { describe, expect, it } from 'vitest'
import { SessionLogOffset } from '@deepseek-ai/dsh-session'
import { appendPluginRecord } from '@deepseek-ai/dsh-session-store'
import { LABEL_RECORD, MAX_LABEL_LENGTH, subagentCatalogOverlayProjection as projection, VISIBILITY_RECORD } from '../src/projection.ts'
import { establish, fixture, id } from './fixture.ts'

/**
 * Fold a Session's log through the unit alone, one new event at a time, so the raw overlay
 * references the live drive compares with `Object.is` carry across appends.
 */
function folder(session: Parameters<typeof appendPluginRecord>[0]) {
  let state = projection.init(session.header, SessionLogOffset(0))
  let seen = 0
  return () => {
    const events = session.snapshotEvents()
    for (const event of events.slice(seen)) state = projection.apply(state, event)
    seen = events.length
    return state
  }
}

const hide = (hidden: boolean, child: string) => ({ version: 1 as const, childId: id(child), hidden })
const label = (value: string | null, child: string) => ({ version: 1 as const, childId: id(child), label: value })

describe('subagentCatalogOverlay projection', () => {
  it('starts empty and keeps one view reference while unrelated events arrive', async () => {
    const { agent, values } = await fixture()
    expect(values().subagentCatalogOverlay).toEqual({ hidden: [], labels: {} })
    const next = folder(agent.session)
    const before = next().overlay
    establish(agent.session, id('a'))
    agent.session.append('subagent/catalog', {
      version: 3, childId: id('b'), childCreatedAt: 2, mode: 'continuable', label: 'b', name: 'b',
    })
    expect(next().overlay).toBe(before)
  })

  it('hides and shows children with set semantics', async () => {
    const { agent, values } = await fixture()
    const next = folder(agent.session)
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'a'))
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'a'))
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'b'))
    expect(values().subagentCatalogOverlay?.hidden).toEqual([id('a'), id('b')])
    const settled = next().overlay
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'b'))
    expect(next().overlay).toBe(settled)
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(false, 'a'))
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(false, 'never-hidden'))
    expect(values().subagentCatalogOverlay?.hidden).toEqual([id('b')])
  })

  it('replaces and clears labels', async () => {
    const { agent, values } = await fixture()
    const next = folder(agent.session)
    appendPluginRecord(agent.session, LABEL_RECORD, label('first', 'a'))
    appendPluginRecord(agent.session, LABEL_RECORD, label('second', 'a'))
    appendPluginRecord(agent.session, LABEL_RECORD, label('other', 'b'))
    expect(values().subagentCatalogOverlay?.labels).toEqual({ [id('a')]: 'second', [id('b')]: 'other' })
    const settled = next().overlay
    appendPluginRecord(agent.session, LABEL_RECORD, label('second', 'a'))
    appendPluginRecord(agent.session, LABEL_RECORD, label(null, 'unlabeled'))
    expect(next().overlay).toBe(settled)
    appendPluginRecord(agent.session, LABEL_RECORD, label(null, 'a'))
    expect(values().subagentCatalogOverlay?.labels).toEqual({ [id('b')]: 'other' })
  })

  it('shows a child again under its creation label when an establishing record arrives later', async () => {
    const { agent, values } = await fixture()
    establish(agent.session, id('a'), 'creation label')
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'a'))
    appendPluginRecord(agent.session, LABEL_RECORD, label('renamed', 'a'))
    appendPluginRecord(agent.session, LABEL_RECORD, label('kept', 'b'))
    establish(agent.session, id('a'), 'creation label')
    expect(values().subagentCatalogOverlay).toEqual({ hidden: [], labels: { [id('b')]: 'kept' } })
  })

  it.each([
    ['0', { version: 0 as const, mode: 'continuable' as const, label: 'x' }],
    ['1', { version: 1 as const, mode: 'unknown' as const }],
    ['2', { version: 2 as const, mode: 'external' as const }],
  ])('treats a version %s catalog record as the establishing record it is', async (_version, descriptor) => {
    const { agent, values } = await fixture()
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'a'))
    appendPluginRecord(agent.session, LABEL_RECORD, label('renamed', 'a'))
    agent.session.append('subagent/catalog', { childId: id('a'), childCreatedAt: 1, ...descriptor })
    expect(values().subagentCatalogOverlay).toEqual({ hidden: [], labels: {} })
  })

  it.each([
    ['unknown version', VISIBILITY_RECORD, { version: 2, childId: 'a', hidden: true }],
    ['extra field', VISIBILITY_RECORD, { version: 1, childId: 'a', hidden: true, extra: 1 }],
    ['non-boolean flag', VISIBILITY_RECORD, { version: 1, childId: 'a', hidden: 'yes' }],
    ['empty child id', VISIBILITY_RECORD, { version: 1, childId: '', hidden: true }],
    ['empty label', LABEL_RECORD, { version: 1, childId: 'a', label: '' }],
    ['padded label', LABEL_RECORD, { version: 1, childId: 'a', label: ' padded ' }],
    ['multiline label', LABEL_RECORD, { version: 1, childId: 'a', label: 'two\nlines' }],
    ['overlong label', LABEL_RECORD, { version: 1, childId: 'a', label: 'x'.repeat(MAX_LABEL_LENGTH + 1) }],
    ['non-object payload', LABEL_RECORD, 'text'],
  ])('skips a malformed record without failing the Session (%s)', async (_name, type, data) => {
    const { agent, values } = await fixture()
    const session = agent.session
    // The log accepts any JSON for a plugin record; only the owner's fold judges it.
    ;(appendPluginRecord as (s: typeof session, t: string, d: unknown) => number)(session, type, data)
    expect(values().subagentCatalogOverlay).toEqual({ hidden: [], labels: {} })
  })

  it('ignores records inside the fork-inherited prefix and applies the Session own suffix', async () => {
    const { agent } = await fixture()
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'inherited'))
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'own'))
    const events = agent.session.snapshotEvents()
    let state = projection.init(agent.session.header, SessionLogOffset(events.length - 1))
    for (const event of events) state = projection.apply(state, event)
    expect(state.overlay.hidden).toEqual([id('own')])
  })

  it('leaves a catalog version this build does not know unread', async () => {
    const { agent } = await fixture()
    appendPluginRecord(agent.session, VISIBILITY_RECORD, hide(true, 'a'))
    establish(agent.session, id('a'))
    const establishing = agent.session.snapshotEvents().at(-1)!
    const future = { ...establishing, data: { ...establishing.data, version: 4 } } as typeof establishing
    const next = folder(agent.session)
    const before = next()
    expect(projection.apply({ ...before, overlay: { hidden: [id('a')], labels: {} } }, future).overlay.hidden).toEqual([id('a')])
  })

  it('accepts its own persisted state and rejects a corrupt one', () => {
    const state = projection.init({ id: id('any') } as Parameters<typeof projection.init>[0], SessionLogOffset(0))
    expect(projection.stateSchema.safeParse(JSON.parse(JSON.stringify(state))).success).toBe(true)
    expect(projection.stateSchema.safeParse({ ...state, overlay: { hidden: 'a', labels: {} } }).success).toBe(false)
    expect(projection.stateSchema.safeParse({ ...state, extra: 1 }).success).toBe(false)
  })
})
