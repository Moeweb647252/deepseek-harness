/** Real Agent, Session store, projections and subagent runtime with the curation service mounted. */
import { Context } from '@deepseek-ai/cordis'
import { onTestFinished } from 'vitest'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { Session, SessionId } from '@deepseek-ai/dsh-session'
import { mountAgentLoopTestDependencies, mountAgentLoopTestHarness } from '@deepseek-ai/dsh-agent-loop-testkit'
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import SubagentCatalogCuration from '../src/index.ts'

export const PARENT = brandString<SessionId>('curation-parent')

/** Id of a child Session by name. */
export const id = (name: string): SessionId => brandString<SessionId>(name)

/** Append one establishing catalog record, as child creation does. */
export function establish(parent: Session, childId: SessionId, label = childId as string, name?: string): void {
  parent.append('subagent/catalog', {
    version: 3, childId, childCreatedAt: 1, mode: 'continuable', label, name: name ?? (childId as string),
  })
}

/** Mount the stack and create the live parent Agent. */
export async function fixture() {
  const ctx = new Context()
  onTestFinished(async () => { await ctx.fiber.dispose() })
  await mountAgentLoopTestDependencies(ctx, { workingDirectory: true })
  const harness = await mountAgentLoopTestHarness(ctx)
  await ctx.plugin(SubagentRuntime)
  const fiber = await ctx.plugin(SubagentCatalogCuration)
  const curation = ctx.subagentCatalogCuration
  const handle = await ctx.agents.create({ sessionId: PARENT })
  const agent = handle.agent
  /** Current projected rows and overlay of the parent, as a client reads them. */
  const values = () => ctx.sessionProjections.snapshot(agent.session, ['subagentCatalog', 'subagentCatalogOverlay']).values
  return { ctx, harness, fiber, curation, handle, agent, values }
}
