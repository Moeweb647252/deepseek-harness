/** A Session written with the plugin stays readable, listable, and resumable without it. */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { afterEach, expect, it, onTestFinished } from 'vitest'
import { mountAgentLoopTestDependencies, mountAgentLoopTestHarness } from '@deepseek-ai/dsh-agent-loop-testkit'
import * as JsonlSessionPersistence from '@deepseek-ai/dsh-session-persistence-jsonl'
import SessionQueryEngine from '@deepseek-ai/dsh-session-query'
import { pluginRecordOf } from '@deepseek-ai/dsh-session-store'
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import SubagentCatalogCuration from '../src/index.ts'
import { establish, id, PARENT } from './fixture.ts'

/** Session query whose search faces are intentionally unavailable. */
class TestSessionQuery extends SessionQueryEngine {
  override searchSessions(): Promise<never> { return Promise.reject(new Error('not configured')) }
  override searchEvents(): Promise<never> { return Promise.reject(new Error('not configured')) }
}

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }) })

/** Boot the persistence stack over one storage root, with or without the curation plugin. */
async function boot(root: string, withCuration: boolean): Promise<Context> {
  const ctx = new Context()
  await mountAgentLoopTestDependencies(ctx, { workingDirectory: true })
  await ctx.plugin(JsonlSessionPersistence, { root })
  await mountAgentLoopTestHarness(ctx)
  await ctx.plugin(TestSessionQuery)
  await ctx.plugin(SubagentRuntime)
  if (withCuration) await ctx.plugin(SubagentCatalogCuration)
  return ctx
}

/** Create a child Session with one logged event, so a later boot finds it in storage. */
async function durableChild(ctx: Context, name: string): Promise<void> {
  (await ctx.agents.create({ sessionId: id(name) })).agent.session.append('subagent/descriptor', { version: 3, mode: 'continuable', provider: 'spawn', label: `creation ${name}` })
}

/** Stored projection values and event types of the parent, read as an observer would. */
async function observe(ctx: Context) {
  using parent = await ctx.sessionQuery.observeSession(PARENT)
  return {
    values: parent.projections?.values,
    records: parent.events.flatMap((event) => {
      const record = pluginRecordOf(event)
      return record === undefined ? [] : [{ type: record.type, ignorable: event.ignorable }]
    }),
    count: parent.events.length,
  }
}

it('lists every child under its creation label without the plugin, keeps its records, and restores the overlay when reinstalled', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-curation-uninstall-'))
  roots.push(root)

  const written = await boot(root, true)
  const agent = (await written.agents.create({ sessionId: PARENT })).agent
  await durableChild(written, 'a')
  await durableChild(written, 'b')
  establish(agent.session, id('a'), 'creation a')
  establish(agent.session, id('b'), 'creation b')
  written.subagentCatalogCuration.setVisibility(agent, id('a'), true)
  written.subagentCatalogCuration.setLabel(agent, id('b'), 'renamed b')
  await written.fiber.dispose()

  const without = await boot(root, false)
  onTestFinished(async () => { await without.fiber.dispose() })
  const read = await observe(without)
  expect(read.values?.subagentCatalog?.map(entry => [entry.id, entry.label])).toEqual([[id('a'), 'creation a'], [id('b'), 'creation b']])
  expect(read.values?.subagentCatalogOverlay).toBeUndefined()
  expect(read.records).toEqual([
    { type: 'plugin:subagent-catalog-curation/visibility', ignorable: true },
    { type: 'plugin:subagent-catalog-curation/label', ignorable: true },
  ])
  expect((await without.subagents.listDescendants(PARENT)).flatMap(entry => entry.kind === 'child' ? [entry.label] : [])).toEqual(['creation a', 'creation b'])

  const resumed = (await without.agents.resume({ resumeSessionId: PARENT })).agent
  await durableChild(without, 'c')
  establish(resumed.session, id('c'), 'creation c')
  await without.fiber.dispose()

  const reinstalled = await boot(root, true)
  onTestFinished(async () => { await reinstalled.fiber.dispose() })
  const restored = await observe(reinstalled)
  expect(restored.records).toHaveLength(2)
  expect(restored.values?.subagentCatalogOverlay).toEqual({ hidden: [id('a')], labels: { [id('b')]: 'renamed b' } })
  expect((await reinstalled.subagents.listDescendants(PARENT)).flatMap(entry => entry.kind === 'child' ? [entry.label] : [])).toEqual(['renamed b', 'creation c'])
})
