import { describe, expect, it } from 'vitest'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { discoverableCatalog } from '../src/catalog-overlay.ts'
import type { SubagentCatalogOverlay } from '../src/catalog-overlay.ts'
import type { SubagentCatalogEntry } from '../src/projection-types.ts'

const id = (value: string): SessionId => brandString<SessionId>(value)
const row = (value: string, mode: 'continuable' | 'external' = 'continuable'): SubagentCatalogEntry =>
  ({ id: id(value), createdAt: 7, mode, label: `label ${value}` })
const overlay = (hidden: string[], labels: Record<string, string> = {}): SubagentCatalogOverlay =>
  ({ hidden: hidden.map(id), labels: Object.fromEntries(Object.entries(labels).map(([key, value]) => [id(key), value])) })

describe('discoverableCatalog', () => {
  it('returns the catalog itself when no overlay exists or the overlay is empty', () => {
    const subagentCatalog = [row('a'), row('b')]
    expect(discoverableCatalog({ subagentCatalog })).toBe(subagentCatalog)
    expect(discoverableCatalog({ subagentCatalog, subagentCatalogOverlay: overlay([]) })).toBe(subagentCatalog)
  })

  it('omits hidden identities and keeps the order of the rest', () => {
    const subagentCatalog = [row('a'), row('b'), row('c')]
    expect(discoverableCatalog({ subagentCatalog, subagentCatalogOverlay: overlay(['b']) }))
      .toEqual([row('a'), row('c')])
  })

  it('replaces only the label, leaving position, mode, and creation time', () => {
    const subagentCatalog = [row('a'), row('b', 'external')]
    expect(discoverableCatalog({ subagentCatalog, subagentCatalogOverlay: overlay([], { b: 'renamed' }) }))
      .toEqual([row('a'), { ...row('b', 'external'), label: 'renamed' }])
    expect(subagentCatalog[1]).toEqual(row('b', 'external'))
  })

  it('ignores overlay entries for identities the catalog does not list', () => {
    const subagentCatalog = [row('a')]
    expect(discoverableCatalog({ subagentCatalog, subagentCatalogOverlay: overlay(['ghost'], { ghost: 'x' }) }))
      .toEqual([row('a')])
  })

  it('does not read labels through the prototype chain', () => {
    const subagentCatalog = [{ ...row('a'), id: id('toString') }]
    expect(discoverableCatalog({ subagentCatalog, subagentCatalogOverlay: overlay(['other'], { other: 'x' }) }))
      .toEqual(subagentCatalog)
  })
})
