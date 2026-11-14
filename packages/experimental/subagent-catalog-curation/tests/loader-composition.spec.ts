/** Real composition: the plugin mounted beside the subagent runtime and its control tool. */

import { afterEach, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import { brandString } from '@deepseek-ai/dsh-brand'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import type { SessionId } from '@deepseek-ai/dsh-session'
import SessionQueryEngine from '@deepseek-ai/dsh-session-query'
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import * as SubagentFork from '@deepseek-ai/dsh-subagent-fork-in-process'
import * as SubagentSpawn from '@deepseek-ai/dsh-subagent-spawn-in-process'
import * as SubagentControl from '@deepseek-ai/dsh-tool-subagent-control'
import Curation from '../src/index.ts'
import { MockAdapter, textResponse, toolCallResponse } from '../../../core/agent-loop/tests/mock-adapter.ts'

/** Session query whose search faces are intentionally unavailable. */
class TestSessionQuery extends SessionQueryEngine {
  override searchSessions(): Promise<never> { return Promise.reject(new Error('not configured')) }
  override searchEvents(): Promise<never> { return Promise.reject(new Error('not configured')) }
}

let ctx: Context | undefined

afterEach(async () => {
  await ctx?.fiber.dispose()
  ctx = undefined
})

it('composes beside the subagent runtime and hides a child from list_agents while send-by-name still resolves it', async () => {
  const context = ctx = new Context()
  await mountAgentLoopTestDependencies(context, { workingDirectory: true })
  await context.plugin(TestSessionQuery)
  await context.plugin(AgentLoop, {})
  await context.plugin(SubagentRuntime)
  await context.plugin(SubagentSpawn, { providerName: 'spawn' })
  await context.plugin(SubagentFork, { providerName: 'fork' })
  await context.plugin(SubagentControl)
  await context.plugin(Curation)

  const adapter = new MockAdapter([toolCallResponse('c1', 'list_agents', {}), textResponse('listed')])
  context.llm.registerAdapter(['mock'], adapter)
  const agent = await context.agentLoop.create(brandString<SessionId>('composed-root'), { provider: 'mock', model: 'mock' })
  for (const name of ['alpha', 'beta']) {
    const child = (await context.agents.create({ sessionId: brandString<SessionId>(name) })).agent
    child.session.append('subagent/descriptor', { version: 3, mode: 'continuable', provider: 'spawn', label: `the ${name} worker` })
    agent.session.append('subagent/catalog', {
      version: 3, childId: child.id, childCreatedAt: 1, mode: 'continuable', label: `the ${name} worker`, name,
    })
  }
  expect(context.subagentCatalogCuration.setVisibility(agent, brandString<SessionId>('alpha'), true)).toEqual({ changed: true })
  expect(context.subagentCatalogCuration.setLabel(agent, brandString<SessionId>('beta'), 'the renamed worker')).toEqual({ changed: true })

  agent.followup(createUserMessage({ content: [{ type: 'text', text: 'who is in my tree?' }], source: { kind: 'user' } }))
  await agent.whenIdle()

  expect(adapter.requests).toHaveLength(2)
  const seen = JSON.stringify(adapter.requests[1])
  expect(seen).toContain('beta [')
  expect(seen).toContain('the renamed worker')
  expect(seen).not.toContain('alpha [')
  expect(seen).not.toContain('the alpha worker')
  expect(await context.subagents.resolveName(agent, 'alpha', new AbortController().signal)).toBe('alpha')
})
