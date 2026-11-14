import { describe, expect, it } from 'vitest'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { SubagentCatalogEntry, SubagentCatalogOverlay, SubagentCatalogValues } from '@deepseek-ai/dsh-subagent/client'
import { discoverableCatalog as hostDiscoverableCatalog } from '../../../subagent/subagent/src/catalog-overlay.ts'
import { discoverableCatalog } from '../src/client/discoverable-catalog.ts'

const id = (value: string): SessionId => brandString<SessionId>(value)
const row = (value: string, mode: 'continuable' | 'external' = 'continuable'): SubagentCatalogEntry =>
  ({ id: id(value), createdAt: 7, mode, label: `label ${value}` })
const overlay = (hidden: string[], labels: Record<string, string> = {}): SubagentCatalogOverlay =>
  ({ hidden: hidden.map(id), labels: Object.fromEntries(Object.entries(labels).map(([key, value]) => [id(key), value])) })

const cases: readonly [string, SubagentCatalogValues & { subagentCatalog: SubagentCatalogEntry[] }][] = [
  ['no overlay', { subagentCatalog: [row('a'), row('b')] }],
  ['empty overlay', { subagentCatalog: [row('a')], subagentCatalogOverlay: overlay([]) }],
  ['hidden row', { subagentCatalog: [row('a'), row('b'), row('c')], subagentCatalogOverlay: overlay(['b']) }],
  ['replaced label', { subagentCatalog: [row('a'), row('b', 'external')], subagentCatalogOverlay: overlay([], { b: 'renamed' }) }],
  ['hidden and relabeled', { subagentCatalog: [row('a'), row('b')], subagentCatalogOverlay: overlay(['a'], { b: 'renamed', a: 'unseen' }) }],
  ['unlisted identities', { subagentCatalog: [row('a')], subagentCatalogOverlay: overlay(['ghost'], { ghost: 'x' }) }],
  ['prototype-named identity', { subagentCatalog: [{ ...row('a'), id: id('toString') }], subagentCatalogOverlay: overlay(['other'], { other: 'x' }) }],
]

describe('browser discoverableCatalog', () => {
  it.each(cases)('agrees with the host function: %s', (_name, values) => {
    expect(discoverableCatalog(values)).toEqual(hostDiscoverableCatalog(values))
  })

  it('returns nothing for an absent catalog', () => {
    expect(discoverableCatalog({})).toBeUndefined()
    expect(discoverableCatalog({ subagentCatalogOverlay: overlay(['a']) })).toBeUndefined()
  })

  it('returns the catalog itself when nothing applies, and a new array otherwise', () => {
    const subagentCatalog = [row('a')]
    expect(discoverableCatalog({ subagentCatalog })).toBe(subagentCatalog)
    expect(discoverableCatalog({ subagentCatalog, subagentCatalogOverlay: overlay([]) })).toBe(subagentCatalog)
    expect(discoverableCatalog({ subagentCatalog, subagentCatalogOverlay: overlay([], { a: 'x' }) })).not.toBe(subagentCatalog)
  })
})
