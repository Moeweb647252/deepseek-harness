/** Real registries mount both menus' positions, send removals to the Host, and remove every contribution on unload. */
import { Context } from '@deepseek-ai/cordis'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import { expect, it, onTestFinished, vi } from 'vitest'
import { inject, mountCuration } from '../src/client/mount.ts'
import { apply as hostApply } from '../src/index.ts'
import type { RemoveButtonInjected } from '../src/client/RemoveButton.tsx'
import type { RemovalNoticeInjected } from '../src/client/RemovalNotice.tsx'

const apply = (ctx: Context) => mountCuration(ctx, { package: '@deepseek-ai/dsh-subagent-catalog-curation', descriptors: [] })
const root = brandString<SessionId>('root')
const parent = brandString<SessionId>('parent')
const child = brandString<SessionId>('child')
const BASES = ['conversation.session.header.actions', 'conversation.session.header.lineage'] as const

async function mount() {
  hostApply()
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(SlotRegistry)
  const slots = ctx.slots
  slots.register({ name: 'root', children: {
    'conversation.session.header.actions.subagent.row': { kind: 'list', scope: 'session', inline: true },
    'conversation.session.header.actions.subagent.notice': { kind: 'list', scope: 'session' },
    'conversation.session.header.lineage.subagent.row': { kind: 'list', scope: 'session', inline: true },
    'conversation.session.header.lineage.subagent.notice': { kind: 'list', scope: 'session' },
  } }, (_props: { renderSlot?: unknown }) => null)
  const setVisibility = vi.fn().mockResolvedValue({ ok: true, value: { changed: true } })
  const unmount = vi.fn(async () => {})
  ctx.provide('remote', { subagentCatalogCuration: { setVisibility }, $mount: vi.fn(async () => unmount) })
  ctx.provide('remote.subagentCatalogCuration', { setVisibility })
  const locale = new LocaleRuntime(ctx)
  ctx.provide('locale', locale)
  const fiber = await ctx.plugin({ inject, apply })
  return { ctx, slots, setVisibility, unmount, locale, fiber }
}

it('registers the row control and notice in both menus, bound to the same removal state', async () => {
  const { slots, setVisibility } = await mount()
  for (const base of BASES) {
    expect(slots.entries(`${base}.subagent.row`).map(entry => entry.options.id)).toEqual(['subagent-catalog-curation'])
    expect(slots.entries(`${base}.subagent.notice`).map(entry => entry.options.id)).toEqual(['subagent-catalog-curation'])
  }
  const row = slots.entries('conversation.session.header.actions.subagent.row')[0]!
  const lineageNotice = slots.entries('conversation.session.header.lineage.subagent.notice')[0]!
  const face = (row.inject as NonNullable<typeof row.inject> & ((sessionId: SessionId) => RemoveButtonInjected))(root)
  const noticeFace = (
    lineageNotice.inject as NonNullable<typeof lineageNotice.inject> & ((sessionId: SessionId) => RemovalNoticeInjected)
  )(root)

  face.remove(root, parent, child)
  expect(setVisibility).toHaveBeenCalledExactlyOnceWith(parent, child, true)
  expect(noticeFace.hooks.menus.getSnapshot().get(root)?.pending.has(child)).toBe(true)
  await vi.waitFor(() => { expect(face.hooks.menus.getSnapshot().get(root)).toEqual({ pending: new Set(), failed: false }) })

  setVisibility.mockResolvedValueOnce({ ok: false })
  face.remove(root, parent, child)
  await vi.waitFor(() => { expect(noticeFace.hooks.menus.getSnapshot().get(root)).toEqual({ pending: new Set(), failed: true }) })
  setVisibility.mockRejectedValueOnce(new Error('connection lost'))
  face.remove(root, parent, child)
  await vi.waitFor(() => { expect(noticeFace.hooks.menus.getSnapshot().get(root)?.failed).toBe(true) })
  noticeFace.close(root)
  expect(face.hooks.menus.getSnapshot().size).toBe(0)
})

it('serves the dictionaries and removes registrations and the Remote on unload', async () => {
  const { slots, unmount, locale, fiber, ctx } = await mount()
  expect(locale.bind('subagentCatalogCuration')('remove.action')).toBe('Remove from list')
  await fiber.dispose()
  expect(unmount).toHaveBeenCalledOnce()
  for (const base of BASES) {
    expect(slots.entries(`${base}.subagent.row`)).toHaveLength(0)
    expect(slots.entries(`${base}.subagent.notice`)).toHaveLength(0)
  }
  vi.spyOn(locale, 'register').mockImplementation(() => { throw new Error('registration failed') })
  const failed = ctx.plugin({ inject, apply })
  await expect(failed.await()).rejects.toThrow('registration failed')
  await failed.dispose()
  expect(unmount).toHaveBeenCalledTimes(2)
})
