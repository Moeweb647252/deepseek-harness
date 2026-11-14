// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import { RemoveButton, type RemoveButtonProps } from '../src/client/RemoveButton.tsx'
import { RemovalNotice, type RemovalNoticeProps } from '../src/client/RemovalNotice.tsx'
import { en } from '../src/client/locales.ts'
import type { MenuState } from '../src/client/store.ts'

afterEach(cleanup)

const root = brandString<SessionId>('root')
const parent = brandString<SessionId>('parent')
const child = brandString<SessionId>('child')
const t: RemoveButtonProps['t'] = makeTranslate(en)
const menus = (state?: MenuState) => <T,>(select: (value: ReadonlyMap<SessionId, MenuState>) => T): T =>
  select(new Map(state === undefined ? [] : [[root, state]]))

function button(over: { running?: boolean; state?: MenuState; remove?: RemoveButtonProps['remove'] } = {}) {
  const remove = over.remove ?? vi.fn()
  const props: RemoveButtonProps = {
    rootSessionId: root, parentSessionId: parent, childSessionId: child, label: 'worker', running: over.running ?? false,
    remove, useMenus: menus(over.state), t,
  }
  return { remove, ...render(<div onClick={() => { throw new Error('row opened') }}><RemoveButton {...props} /></div>) }
}

it('asks the Host to remove the child without opening the row or leaking keys to the tree', () => {
  const { remove } = button()
  const control = screen.getByRole('button', { name: 'Remove worker from the list' })
  expect(control.getAttribute('aria-disabled')).toBe('false')
  const keys = vi.fn()
  document.addEventListener('keydown', keys)
  fireEvent.keyDown(control, { key: 'Enter' })
  document.removeEventListener('keydown', keys)
  expect(keys).not.toHaveBeenCalled()
  fireEvent.click(control)
  expect(remove).toHaveBeenCalledExactlyOnceWith(root, parent, child)
})

it('stays visible but inert while the child runs, without opening the row', () => {
  const { remove } = button({ running: true })
  const control = screen.getByRole('button', { name: 'Cannot remove worker while it is running' })
  expect(control.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(control)
  expect(remove).not.toHaveBeenCalled()
})

it('stays inert while its own request is pending, but not for another child', () => {
  const { remove } = button({ state: { pending: new Set([child]), failed: false } })
  const control = screen.getByRole('button', { name: 'Remove worker from the list' })
  expect(control.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(control)
  expect(remove).not.toHaveBeenCalled()
  cleanup()
  button({ state: { pending: new Set([brandString<SessionId>('sibling')]), failed: false } })
  expect(screen.getByRole('button', { name: 'Remove worker from the list' }).getAttribute('aria-disabled')).toBe('false')
})

function notice(state?: MenuState, close: RemovalNoticeProps['close'] = vi.fn()) {
  const props: RemovalNoticeProps = { rootSessionId: root, useMenus: menus(state), close, t }
  return { close, ...render(<RemovalNotice {...props} />) }
}

it('shows the localized alert only while the latest removal failed', () => {
  const { unmount } = notice({ pending: new Set(), failed: true })
  expect(screen.getByRole('alert').textContent).toBe('Unable to remove the subagent. Try again.')
  unmount()
  notice({ pending: new Set(), failed: false })
  expect(screen.queryByRole('alert')).toBeNull()
})

it('ends the menu occurrence when the menu unmounts', () => {
  const { close, unmount } = notice()
  expect(close).not.toHaveBeenCalled()
  unmount()
  expect(close).toHaveBeenCalledExactlyOnceWith(root)
})
