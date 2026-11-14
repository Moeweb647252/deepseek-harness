/** Pending removals and the failure notice of the subagent catalog menus that are currently open. */
import type { SessionId } from '@deepseek-ai/dsh-session/types'

/** State of one open menu, keyed by the Session that roots it. */
export interface MenuState {
  /** Children whose removal the Host is still acknowledging. */
  readonly pending: ReadonlySet<SessionId>
  /** Whether the latest removal in this menu failed. */
  readonly failed: boolean
}

/** Handle that settles one removal for the menu occurrence that started it. */
export interface RemovalToken {
  /** Menu root the removal started under. */
  readonly rootSessionId: SessionId
  /** Child being removed. */
  readonly childSessionId: SessionId
  /** Occurrence of that menu, so a settlement after the menu closed is dropped. */
  readonly occurrence: number
}

/**
 * Per-menu removal state shared by the row buttons and the menu notice. A menu
 * occurrence starts with its first removal and ends when the notice unmounts,
 * so a late settlement cannot leak a pending mark or a stale failure into the
 * next occurrence.
 */
export class MenuStore {
  private snapshot: ReadonlyMap<SessionId, MenuState> = new Map()
  private readonly occurrences = new Map<SessionId, number>()
  private readonly listeners = new Set<() => void>()
  private nextOccurrence = 0

  /**
   * Current state of every open menu with an active occurrence.
   * @returns an immutable map that is replaced on every change.
   */
  getSnapshot = (): ReadonlyMap<SessionId, MenuState> => this.snapshot

  /**
   * Observe state changes.
   * @param listener - called after each replaced snapshot.
   * @returns the unsubscribe function.
   */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /**
   * Mark one child pending and clear the menu's previous failure.
   * @param rootSessionId - Session rooting the open menu.
   * @param childSessionId - child whose removal starts.
   * @returns the token that settles this removal.
   */
  begin(rootSessionId: SessionId, childSessionId: SessionId): RemovalToken {
    let occurrence = this.occurrences.get(rootSessionId)
    if (occurrence === undefined) {
      occurrence = this.nextOccurrence++
      this.occurrences.set(rootSessionId, occurrence)
    }
    const current = this.snapshot.get(rootSessionId)
    this.publish(rootSessionId, { pending: new Set([...current?.pending ?? [], childSessionId]), failed: false })
    return { rootSessionId, childSessionId, occurrence }
  }

  /**
   * Settle one removal; a settlement for a closed menu occurrence changes nothing.
   * @param token - token returned by {@link begin}.
   * @param failed - whether the Host refused or the call was lost.
   */
  settle(token: RemovalToken, failed: boolean): void {
    if (this.occurrences.get(token.rootSessionId) !== token.occurrence) return
    const current = this.snapshot.get(token.rootSessionId)
    const pending = new Set(current?.pending)
    pending.delete(token.childSessionId)
    this.publish(token.rootSessionId, { pending, failed: failed || current?.failed === true })
  }

  /**
   * End the menu occurrence when its menu closes.
   * @param rootSessionId - Session rooting the closed menu.
   */
  close(rootSessionId: SessionId): void {
    if (!this.occurrences.delete(rootSessionId)) return
    const next = new Map(this.snapshot)
    next.delete(rootSessionId)
    this.replace(next)
  }

  private publish(rootSessionId: SessionId, state: MenuState): void {
    this.replace(new Map(this.snapshot).set(rootSessionId, state))
  }

  private replace(next: ReadonlyMap<SessionId, MenuState>): void {
    this.snapshot = next
    for (const listener of this.listeners) listener()
  }
}
