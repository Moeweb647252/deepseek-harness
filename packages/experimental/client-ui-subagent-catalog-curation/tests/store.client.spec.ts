import { expect, it, vi } from 'vitest'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import { MenuStore } from '../src/client/store.ts'

const root = brandString<SessionId>('root')
const child = (name: string) => brandString<SessionId>(name)

it('marks children pending per menu and clears the previous failure when a removal begins', () => {
  const store = new MenuStore()
  const first = store.begin(root, child('a'))
  store.begin(root, child('b'))
  store.begin(child('other-root'), child('a'))
  expect([...store.getSnapshot().get(root)?.pending ?? []]).toEqual([child('a'), child('b')])
  store.settle(first, true)
  expect(store.getSnapshot().get(root)).toEqual({ pending: new Set([child('b')]), failed: true })
  store.begin(root, child('c'))
  expect(store.getSnapshot().get(root)?.failed).toBe(false)
})

it('keeps a failure until the next removal begins even when a later removal succeeds', () => {
  const store = new MenuStore()
  const failing = store.begin(root, child('a'))
  const succeeding = store.begin(root, child('b'))
  store.settle(failing, true)
  store.settle(succeeding, false)
  expect(store.getSnapshot().get(root)).toEqual({ pending: new Set(), failed: true })
})

it('drops a settlement that arrives after its menu closed, even when a new occurrence began', () => {
  const store = new MenuStore()
  const stale = store.begin(root, child('a'))
  store.close(root)
  expect(store.getSnapshot().has(root)).toBe(false)
  store.begin(root, child('b'))
  store.settle(stale, true)
  expect(store.getSnapshot().get(root)).toEqual({ pending: new Set([child('b')]), failed: false })
  store.close(root)
  store.settle(stale, true)
  expect(store.getSnapshot().size).toBe(0)
})

it('ignores closing a menu that never began a removal and notifies subscribers once per change', () => {
  const store = new MenuStore()
  const listener = vi.fn()
  const unsubscribe = store.subscribe(listener)
  store.close(root)
  expect(listener).not.toHaveBeenCalled()
  const token = store.begin(root, child('a'))
  store.settle(token, false)
  store.close(root)
  expect(listener).toHaveBeenCalledTimes(3)
  unsubscribe()
  store.begin(root, child('a'))
  expect(listener).toHaveBeenCalledTimes(3)
})
