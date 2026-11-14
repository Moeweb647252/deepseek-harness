/** Failure notice shown above a subagent catalog menu's tree while the menu is open. */
import { useEffect } from 'react'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-client-ui-subagent/client'
import type { MenuState } from './store.ts'
import { NS } from './locales.ts'
import css from './RemovalNotice.module.css'

/** Slot positions this notice occupies. */
export type RemovalNoticeSlot =
  | 'conversation.session.header.actions.subagent.notice'
  | 'conversation.session.header.lineage.subagent.notice'

/** Menu state and its end-of-occurrence signal supplied by the registration. */
export interface RemovalNoticeInjected {
  /**
   * End the menu occurrence when the menu unmounts.
   * @param rootSessionId - Session rooting the closed menu.
   */
  close: (rootSessionId: SessionId) => void
  hooks: { menus: HostObservable<ReadonlyMap<SessionId, MenuState>> }
}

/** Props the failure notice reads: its owner field, translator, and the injected face. */
export type RemovalNoticeProps =
  Pick<PropsRuntime<RemovalNoticeSlot>, 'rootSessionId'> & PropsLocale<typeof NS> & InjectFace<RemovalNoticeInjected>

/**
 * Show the latest removal failure of this menu. The notice mounts with the menu
 * and ends the menu occurrence on unmount, so nothing outlives the open menu.
 * @param props - menu root, translator, and the injected state.
 * @returns an alert while the latest removal failed, otherwise nothing.
 */
export function RemovalNotice({ rootSessionId, useMenus, close, t }: RemovalNoticeProps) {
  const failed = useMenus(menus => menus.get(rootSessionId)?.failed === true)
  useEffect(() => () => { close(rootSessionId) }, [close, rootSessionId])
  return failed ? <div className={css.notice} role="alert">{t('remove.error')}</div> : null
}
