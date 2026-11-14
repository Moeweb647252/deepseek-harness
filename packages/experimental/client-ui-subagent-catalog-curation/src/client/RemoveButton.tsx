/** Row control that removes one child from a subagent catalog menu. */
import { IconTrashOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-client-ui-subagent/client'
import type { MenuState } from './store.ts'
import { NS } from './locales.ts'
import css from './RemoveButton.module.css'

/** Slot positions this control occupies; both menus of a header contribute the same control. */
export type RemoveButtonSlot =
  | 'conversation.session.header.actions.subagent.row'
  | 'conversation.session.header.lineage.subagent.row'

/** Removal action and menu state supplied by the registration. */
export interface RemoveButtonInjected {
  /**
   * Ask the Host to remove one child from its parent's list.
   * @param rootSessionId - Session rooting the open menu.
   * @param parentSessionId - parent whose catalog lists the child.
   * @param childSessionId - child to remove; its Session stays readable.
   */
  remove: (rootSessionId: SessionId, parentSessionId: SessionId, childSessionId: SessionId) => void
  hooks: { menus: HostObservable<ReadonlyMap<SessionId, MenuState>> }
}

/** Props the row control reads: its row owner fields, translator, and the injected face. */
export type RemoveButtonProps =
  Pick<PropsRuntime<RemoveButtonSlot>, 'rootSessionId' | 'parentSessionId' | 'childSessionId' | 'label' | 'running'>
  & PropsLocale<typeof NS> & InjectFace<RemoveButtonInjected>

/**
 * A running child and one whose own request is pending keep the control visible
 * with `aria-disabled`, so the row geometry stays stable, the Tooltip still
 * shows the reason on hover or focus, and a click never reaches the row.
 * @param props - row owner fields, translator, and the injected action.
 * @returns the removal button.
 */
export function RemoveButton({
  rootSessionId, parentSessionId, childSessionId, label, running, remove, useMenus, t,
}: RemoveButtonProps) {
  const pending = useMenus(menus => menus.get(rootSessionId)?.pending.has(childSessionId) === true)
  const blocked = running || pending
  const hint = running ? 'remove.running' : pending ? 'remove.pending' : 'remove.action'
  return (
    <Tooltip label={t(hint)} side="bottom" align="end">
      <button
        type="button"
        className={css.button}
        aria-label={t(running ? 'remove.running.aria' : 'remove.aria', { label })}
        aria-disabled={blocked}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          if (!blocked) remove(rootSessionId, parentSessionId, childSessionId)
        }}
        onKeyDown={(event) => { event.stopPropagation() }}
      >
        <IconTrashOutlineRegular size={14} />
      </button>
    </Tooltip>
  )
}
