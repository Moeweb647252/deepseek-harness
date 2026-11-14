import { describe, expect, it, vi } from 'vitest'
import { appendPluginRecord, pluginRecordOf } from '@deepseek-ai/dsh-session-store'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { MAX_LABEL_LENGTH } from '../src/projection.ts'
import { LABEL_RECORD, VISIBILITY_RECORD } from '../src/projection.ts'
import { establish, fixture, id } from './fixture.ts'

vi.mock('@deepseek-ai/dsh-session-store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@deepseek-ai/dsh-session-store')>()
  return { ...actual, appendPluginRecord: vi.fn(actual.appendPluginRecord) }
})

/** Records the curation service has appended to the Session, oldest first. */
function records(agent: Agent) {
  return agent.session.snapshotEvents().flatMap((event) => {
    const record = pluginRecordOf(event)
    return record === undefined ? [] : [{ type: record.type, data: record.data, ignorable: event.ignorable }]
  })
}

/** The value a synchronous call throws, or undefined when it returns. */
function thrown(run: () => unknown): unknown {
  try {
    run()
  } catch (error: unknown) {
    return error
  }
  return undefined
}

describe('setVisibility', () => {
  it('hides a listed child through one ignorable record and answers a repeat without appending', async () => {
    const { curation, agent, values } = await fixture()
    establish(agent.session, id('a'))
    establish(agent.session, id('b'))

    expect(curation.setVisibility(agent, id('a'), true)).toEqual({ changed: true })
    expect(curation.setVisibility(agent, id('a'), true)).toEqual({ changed: false })
    expect(records(agent)).toEqual([
      { type: VISIBILITY_RECORD, data: { version: 1, childId: 'a', hidden: true }, ignorable: true },
    ])
    expect(values().subagentCatalogOverlay?.hidden).toEqual([id('a')])
    expect(values().subagentCatalog?.map(entry => entry.id)).toEqual([id('a'), id('b')])
  })

  it('shows a hidden child again and ignores showing a visible one', async () => {
    const { curation, agent, values } = await fixture()
    establish(agent.session, id('a'))
    expect(curation.setVisibility(agent, id('a'), false)).toEqual({ changed: false })
    curation.setVisibility(agent, id('a'), true)
    expect(curation.setVisibility(agent, id('a'), false)).toEqual({ changed: true })
    expect(values().subagentCatalogOverlay?.hidden).toEqual([])
    expect(records(agent)).toHaveLength(2)
  })

  it('treats hiding an identity the catalog does not list as already converged', async () => {
    const { curation, agent } = await fixture()
    expect(curation.setVisibility(agent, id('ghost'), true)).toEqual({ changed: false })
    expect(records(agent)).toEqual([])
  })

  it('lists a hidden child again after a later establishing record', async () => {
    const { curation, agent, values } = await fixture()
    establish(agent.session, id('a'))
    curation.setVisibility(agent, id('a'), true)
    establish(agent.session, id('a'))
    expect(values().subagentCatalogOverlay?.hidden).toEqual([])
    expect(curation.setVisibility(agent, id('a'), true)).toEqual({ changed: true })
  })

  it('refuses to hide a running child and appends nothing', async () => {
    const { ctx, curation, agent } = await fixture()
    establish(agent.session, id('a'))
    const running = Object.create(agent, { status: { value: 'running' } }) as Agent
    vi.spyOn(ctx.agents, 'get').mockImplementation(sessionId => sessionId === id('a') ? running : undefined)

    expect(() => curation.setVisibility(agent, id('a'), true)).toThrow(expect.objectContaining({
      code: 'subagent-catalog-curation/child-running', details: { childSessionId: id('a') },
    }))
    expect(records(agent)).toEqual([])
  })

  it('answers an append failure as internal and keeps the log unchanged', async () => {
    const { curation, agent } = await fixture()
    establish(agent.session, id('a'))
    vi.mocked(appendPluginRecord).mockImplementationOnce(() => { throw new Error('log closed') })

    const failure = thrown(() => curation.setVisibility(agent, id('a'), true))
    expect(failure).toMatchObject({ code: 'gateway/internal', cause: { message: 'log closed' } })
    expect(records(agent)).toEqual([])
  })
})

describe('setLabel', () => {
  it('replaces a listed child label, converges on a repeat, and clears it with null', async () => {
    const { curation, agent, values } = await fixture()
    establish(agent.session, id('a'))

    expect(curation.setLabel(agent, id('a'), 'Reviewer')).toEqual({ changed: true })
    expect(curation.setLabel(agent, id('a'), 'Reviewer')).toEqual({ changed: false })
    expect(values().subagentCatalogOverlay?.labels).toEqual({ [id('a')]: 'Reviewer' })
    expect(curation.setLabel(agent, id('a'), null)).toEqual({ changed: true })
    expect(curation.setLabel(agent, id('a'), null)).toEqual({ changed: false })
    expect(values().subagentCatalogOverlay?.labels).toEqual({})
    expect(records(agent).map(record => record.type)).toEqual([LABEL_RECORD, LABEL_RECORD])
  })

  it('does not read labels through the prototype chain', async () => {
    const { curation, agent } = await fixture()
    establish(agent.session, id('toString'), 'plain', 'proto')
    expect(curation.setLabel(agent, id('toString'), null)).toEqual({ changed: false })
    expect(curation.setLabel(agent, id('toString'), 'x')).toEqual({ changed: true })
  })

  it('relabels a hidden child and ignores an identity the catalog does not list', async () => {
    const { curation, agent } = await fixture()
    establish(agent.session, id('a'))
    curation.setVisibility(agent, id('a'), true)
    expect(curation.setLabel(agent, id('a'), 'Quiet')).toEqual({ changed: true })
    expect(curation.setLabel(agent, id('ghost'), 'Ghost')).toEqual({ changed: false })
    expect(records(agent)).toHaveLength(2)
  })

  it.each([
    ['empty', ''],
    ['padded', ' a '],
    ['multiline', 'a\nb'],
    ['control character', 'a\u0007b'],
    ['overlong', 'x'.repeat(MAX_LABEL_LENGTH + 1)],
  ])('rejects a %s label before reading the log', async (_name, label) => {
    const { curation, agent } = await fixture()
    establish(agent.session, id('a'))
    expect(() => curation.setLabel(agent, id('a'), label)).toThrow(expect.objectContaining({ code: 'gateway/bad-request' }))
    expect(records(agent)).toEqual([])
  })

  it('accepts a label of exactly the maximum length', async () => {
    const { curation, agent } = await fixture()
    establish(agent.session, id('a'))
    expect(curation.setLabel(agent, id('a'), 'x'.repeat(MAX_LABEL_LENGTH))).toEqual({ changed: true })
  })
})

describe('lifecycle', () => {
  it('registers the overlay projection and the service for its fiber only', async () => {
    const { ctx, fiber, values } = await fixture()
    expect(ctx.get('subagentCatalogCuration') !== undefined).toBe(true)
    expect(values().subagentCatalogOverlay).toEqual({ hidden: [], labels: {} })
    await fiber.dispose()
    expect(ctx.get('subagentCatalogCuration')).toBeUndefined()
    expect(values().subagentCatalogOverlay).toBeUndefined()
    expect(values().subagentCatalog).toEqual([])
  })
})
