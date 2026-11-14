/** The control and notice through the production slot renderer, scope providers, and locale. */
// @vitest-environment jsdom
import { expect, it, onTestFinished, vi } from 'vitest'
import { act, fireEvent } from '@testing-library/react'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { SlotTestRuntime } from '@deepseek-ai/dsh-client-test-runtime'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { Context } from '@deepseek-ai/cordis'
import { registerCurationUi } from '../src/client/mount.ts'

const root = brandString<SessionId>('slot-root')
const parent = brandString<SessionId>('slot-parent')
const child = brandString<SessionId>('slot-child')

async function bench() {
  const runtime = await SlotTestRuntime.create()
  onTestFinished(() => runtime.dispose())
  const locale = new LocaleRuntime(runtime.ctx)
  runtime.ctx.provide('locale', locale)
  runtime.slots.installLocale(locale)
  await runtime.declare({
    'conversation.session.header.actions.subagent.row': { kind: 'list', scope: 'session', inline: true },
    'conversation.session.header.actions.subagent.notice': { kind: 'list', scope: 'session' },
    'conversation.session.header.lineage.subagent.row': { kind: 'list', scope: 'session', inline: true },
    'conversation.session.header.lineage.subagent.notice': { kind: 'list', scope: 'session' },
  })
  const setVisibility = vi.fn().mockResolvedValue({ ok: true, value: { changed: true } })
  runtime.remote.provideNamespaces({ subagentCatalogCuration: { setVisibility } })
  await runtime.mount({ inject: ['slots', 'locale'], apply: (ctx: Context) => { registerCurationUi(ctx) } })
  await runtime.sessions.add({ id: root })
  const session = runtime.sessions.retainFor(runtime.ctx, root)
  const owner = { rootSessionId: root, parentSessionId: parent, childSessionId: child, label: 'worker', running: false }
  return { runtime, session, setVisibility, owner }
}

it('renders the remove control in both menus and sends the removal for the row it sits on', async () => {
  const { runtime, session, setVisibility, owner } = await bench()
  for (const base of ['actions', 'lineage'] as const) {
    const view = runtime.renderSlot(`conversation.session.header.${base}.subagent.row`, owner, { session })
    const button = await view.view.findByRole('button', { name: 'Remove worker from the list' })
    expect(button.getAttribute('aria-disabled')).toBe('false')
    fireEvent.click(button)
    expect(setVisibility).toHaveBeenLastCalledWith(parent, child, true)
  }
  expect(setVisibility).toHaveBeenCalledTimes(2)
})

it('keeps the control inert while the child runs and while its request is pending', async () => {
  const { runtime, session, setVisibility, owner } = await bench()
  const running = runtime.renderSlot('conversation.session.header.actions.subagent.row', { ...owner, running: true }, { session })
  const inert = await running.view.findByRole('button', { name: 'Cannot remove worker while it is running' })
  fireEvent.click(inert)
  expect(setVisibility).not.toHaveBeenCalled()

  let settle: (value: { ok: true; value: { changed: boolean } }) => void = () => {}
  setVisibility.mockReturnValueOnce(new Promise((resolve) => { settle = resolve }))
  const view = runtime.renderSlot('conversation.session.header.lineage.subagent.row', owner, { session })
  fireEvent.click(await view.view.findByRole('button', { name: 'Remove worker from the list' }))
  await vi.waitFor(() => { expect(view.view.getByRole('button').getAttribute('aria-disabled')).toBe('true') })
  await act(async () => { settle({ ok: true, value: { changed: true } }) })
  await vi.waitFor(() => { expect(view.view.getByRole('button').getAttribute('aria-disabled')).toBe('false') })
})

it('shows the failure alert in the notice of the menu whose row failed', async () => {
  const { runtime, session, setVisibility, owner } = await bench()
  setVisibility.mockResolvedValueOnce({ ok: false })
  const row = runtime.renderSlot('conversation.session.header.actions.subagent.row', owner, { session })
  const notice = runtime.renderSlot('conversation.session.header.actions.subagent.notice', { rootSessionId: root }, { session })
  expect(notice.view.queryByRole('alert')).toBeNull()
  fireEvent.click(await row.view.findByRole('button', { name: 'Remove worker from the list' }))
  expect((await notice.view.findByRole('alert')).textContent).toBe('Unable to remove the subagent. Try again.')
})
