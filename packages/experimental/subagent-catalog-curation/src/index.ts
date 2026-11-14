/** Optional owner control over which direct subagents a parent's discovery surfaces list, and under which label. */
import { Service, type Context } from '@deepseek-ai/cordis'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { appendPluginRecord } from '@deepseek-ai/dsh-session-store'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { ProjectionHandle } from '@deepseek-ai/dsh-session-projection'
import type {} from '@deepseek-ai/dsh-subagent'
import {
  LABEL_RECORD, labelSchema, subagentCatalogOverlayProjection, VISIBILITY_RECORD,
  type CurationProjectionState,
} from './projection.ts'
import type {} from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context { subagentCatalogCuration: SubagentCatalogCuration }
}

/**
 * Owner-side catalog curation. The overlay never changes catalog membership:
 * authorization, name reservation, and address resolution keep reading the
 * unmodified `subagentCatalog`, so a hidden child still receives messages by
 * identity or name and keeps its reserved name. Hiding and relabeling only
 * change what discovery surfaces list.
 */
export default class SubagentCatalogCuration extends TypertRemoteService {
  static inject = ['agents', 'sessionProjections']

  private projection!: ProjectionHandle<CurationProjectionState>

  /** @param ctx - owning plugin context. */
  constructor(ctx: Context) {
    super(ctx, 'subagentCatalogCuration')
  }

  protected async [Service.init](): Promise<void> {
    this.projection = await this.ctx.sessionProjections.register(subagentCatalogOverlayProjection)
  }

  /**
   * Hide or show one direct child in its parent's discovery surfaces without
   * deleting, interrupting, or unlisting the child Session. Repeated, racing,
   * and inapplicable calls converge: hiding an identity the catalog does not
   * list, hiding a hidden child, and showing a visible child append nothing.
   * @param agent - live Agent of the durable parent whose catalog lists the child.
   * @param childSessionId - direct-child Session identity.
   * @param hidden - `true` to hide, `false` to show again.
   * @returns whether a record was appended.
   * @throws {RemoteError} `subagent-catalog-curation/child-running` when hiding a child that is inside a turn,
   *   otherwise `gateway/internal` when the record cannot be appended.
   */
  @Remote
  setVisibility(agent: Agent, childSessionId: SessionId, hidden: boolean): { readonly changed: boolean } {
    const isHidden = this.projection.stateOf(agent.session).overlay.hidden.includes(childSessionId)
    if (hidden === isHidden) return { changed: false }
    if (hidden) {
      if (this.ctx.sessionProjections.snapshot(agent.session, ['subagentCatalog']).values.subagentCatalog
        ?.some(entry => entry.id === childSessionId) !== true) return { changed: false }
      if (this.ctx.agents.get(childSessionId)?.status === 'running') {
        throw new RemoteError('subagent-catalog-curation/child-running', `subagent "${childSessionId}" is running`, { childSessionId })
      }
    }
    this.append(agent, VISIBILITY_RECORD, { version: 1, childId: childSessionId, hidden })
    return { changed: true }
  }

  /**
   * Replace or clear the display label of one direct child. The label appears
   * in model-visible `list_agents` output, so it is one trimmed printable line
   * of at most 80 characters.
   * @param agent - live Agent of the durable parent whose catalog lists the child.
   * @param childSessionId - direct-child Session identity.
   * @param label - replacement label, or `null` to restore the creation label.
   * @returns whether a record was appended; a label equal to the current one, or
   *   any label for an identity the catalog does not list, appends nothing.
   * @throws {RemoteError} `gateway/bad-request` for an invalid label, otherwise `gateway/internal`
   *   when the record cannot be appended.
   */
  @Remote
  setLabel(agent: Agent, childSessionId: SessionId, label: string | null): { readonly changed: boolean } {
    if (label !== null) {
      const parsed = labelSchema.safeParse(label)
      if (!parsed.success) throw new RemoteError('gateway/bad-request', 'invalid subagent label', { issues: parsed.error.issues })
    }
    const { labels } = this.projection.stateOf(agent.session).overlay
    if ((Object.hasOwn(labels, childSessionId) ? labels[childSessionId] : null) === label) return { changed: false }
    const listed = this.ctx.sessionProjections.snapshot(agent.session, ['subagentCatalog']).values.subagentCatalog
      ?.some(entry => entry.id === childSessionId) === true
    if (!listed) return { changed: false }
    this.append(agent, LABEL_RECORD, { version: 1, childId: childSessionId, label })
    return { changed: true }
  }

  private append<K extends typeof VISIBILITY_RECORD | typeof LABEL_RECORD>(
    agent: Agent, type: K, data: Parameters<typeof appendPluginRecord<K>>[2],
  ): void {
    try {
      appendPluginRecord(agent.session, type, data)
    } catch (error: unknown) {
      throw new RemoteError('gateway/internal', 'subagent catalog curation failed', {}, { cause: error })
    }
  }
}
