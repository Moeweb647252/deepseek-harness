/**
 * The `subagentCatalogOverlay` projection: which direct children a parent's
 * discovery surfaces omit and which display labels replace the creation labels.
 * The records are plugin-owned and ignorable, so a reader without this plugin
 * keeps and skips them and lists every child under its creation label.
 */

import { z } from 'zod'
import { brandString } from '@deepseek-ai/dsh-brand'
import { pluginRecordOf } from '@deepseek-ai/dsh-session-store'
import type { SessionEvent, SessionId } from '@deepseek-ai/dsh-session'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import type { SubagentCatalogOverlay } from '@deepseek-ai/dsh-subagent/client'

/** Record type that hides or shows one direct child. */
export const VISIBILITY_RECORD = 'plugin:subagent-catalog-curation/visibility'
/** Record type that replaces or clears one direct child's display label. */
export const LABEL_RECORD = 'plugin:subagent-catalog-curation/label'

/** Longest display label in characters; the label reaches model-visible `list_agents` output. */
export const MAX_LABEL_LENGTH = 80

/** Payload of {@link VISIBILITY_RECORD}. */
export interface VisibilityRecord {
  /** Record payload version owned by this plugin. */
  readonly version: 1
  /** Direct child the record applies to. */
  readonly childId: SessionId
  /** `true` hides the child from discovery surfaces; `false` shows it again. */
  readonly hidden: boolean
}

/** Payload of {@link LABEL_RECORD}. */
export interface LabelRecord {
  /** Record payload version owned by this plugin. */
  readonly version: 1
  /** Direct child the record applies to. */
  readonly childId: SessionId
  /** Replacement display label, or `null` to restore the creation label. */
  readonly label: string | null
}

declare module '@deepseek-ai/dsh-session/types' {
  interface PluginRecordMap {
    /** The owner hid or showed one direct child in its parent's discovery surfaces. */
    'plugin:subagent-catalog-curation/visibility': VisibilityRecord
    /** The owner replaced or cleared one direct child's display label. */
    'plugin:subagent-catalog-curation/label': LabelRecord
  }
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    /** Hidden children and replacement labels of a parent Session's direct children. */
    subagentCatalogOverlay: SubagentCatalogOverlay
  }
}

/** Host state of the overlay unit. */
export interface CurationProjectionState {
  /** Events below this offset are fork-inherited and carry no overlay. */
  readonly inheritedEventCount: number
  /** Current overlay; its reference changes only when the overlay does. */
  readonly overlay: SubagentCatalogOverlay
}

const sessionIdSchema = z.string().min(1).transform(value => brandString<SessionId>(value))

/** A display label: one line of printable characters within {@link MAX_LABEL_LENGTH}, with no outer whitespace. */
export const labelSchema = z.string().min(1).max(MAX_LABEL_LENGTH)
  .refine(value => value === value.trim() && !/\p{Cc}/u.test(value), 'label must be one trimmed printable line')

const visibilitySchema = z.object({ version: z.literal(1), childId: sessionIdSchema, hidden: z.boolean() }).strict()
const labelRecordSchema = z.object({ version: z.literal(1), childId: sessionIdSchema, label: labelSchema.nullable() }).strict()
const overlaySchema: z.ZodType<SubagentCatalogOverlay> = z.object({
  hidden: z.array(sessionIdSchema),
  labels: z.record(z.string(), labelSchema),
}).strict()
const stateSchema: z.ZodType<CurationProjectionState> = z.object({
  inheritedEventCount: z.number().int().nonnegative(),
  overlay: overlaySchema,
}).strict()

/** Overlay with no hidden child and no replacement label. */
const EMPTY_OVERLAY: SubagentCatalogOverlay = { hidden: [], labels: {} }

/** Drop every adjustment for a child whose establishing catalog record just arrived. */
function forget(state: CurationProjectionState, childId: SessionId): CurationProjectionState {
  const { hidden, labels } = state.overlay
  const wasHidden = hidden.includes(childId)
  const wasLabeled = Object.hasOwn(labels, childId)
  if (!wasHidden && !wasLabeled) return state
  const { [childId]: _dropped, ...rest } = labels
  return { ...state, overlay: { hidden: hidden.filter(id => id !== childId), labels: rest } }
}

/**
 * Fold overlay records in log order. A later establishing catalog record for a
 * child restores its creation label and shows it again; a record that fails
 * validation is skipped, because a restored record carries whatever an earlier
 * build wrote. Records below the fork-inherited offset are ignored, matching
 * the catalog they adjust.
 */
export const subagentCatalogOverlayProjection = {
  key: 'subagentCatalogOverlay',
  stateVersion: 1,
  stateSchema,
  init: (_header, inheritedEventCount): CurationProjectionState => ({ inheritedEventCount, overlay: EMPTY_OVERLAY }),
  apply: (state, event: SessionEvent) => {
    if (event.seq < state.inheritedEventCount) return state
    if (event.type === 'subagent/catalog') {
      const data = event.data
      switch (data.version) {
        case 0:
        case 1:
        case 2:
        case 3:
          return forget(state, data.childId)
        default: {
          // A catalog version this build does not know stays unread: the compiler flags it here when the catalog gains one.
          data satisfies never
          return state
        }
      }
    }
    const record = pluginRecordOf(event)
    if (record?.type === VISIBILITY_RECORD) {
      const parsed = visibilitySchema.safeParse(record.data)
      if (!parsed.success) return state
      const { childId, hidden } = parsed.data
      const isHidden = state.overlay.hidden.includes(childId)
      if (hidden === isHidden) return state
      return {
        ...state,
        overlay: {
          ...state.overlay,
          hidden: hidden ? [...state.overlay.hidden, childId] : state.overlay.hidden.filter(id => id !== childId),
        },
      }
    }
    if (record?.type === LABEL_RECORD) {
      const parsed = labelRecordSchema.safeParse(record.data)
      if (!parsed.success) return state
      const { childId, label } = parsed.data
      const current = Object.hasOwn(state.overlay.labels, childId) ? state.overlay.labels[childId] : null
      if (label === current) return state
      const { [childId]: _dropped, ...rest } = state.overlay.labels
      return { ...state, overlay: { ...state.overlay, labels: label === null ? rest : { ...rest, [childId]: label } } }
    }
    return state
  },
  wire: { viewSchema: overlaySchema, view: state => state.overlay },
} satisfies ProjectionDefinition<'subagentCatalogOverlay', CurationProjectionState>
