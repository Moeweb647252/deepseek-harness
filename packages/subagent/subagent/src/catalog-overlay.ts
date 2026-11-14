/**
 * Display overlay that an owner plugin layers over a parent's direct-child
 * catalog, and the one function that applies it. The overlay changes which
 * children discovery surfaces list and how they label them; it never changes
 * catalog membership, which authorization, name reservation, and address
 * resolution keep reading from the unmodified `subagentCatalog` projection.
 * Browser bundles cannot import runtime values from another plugin, so
 * `dsh-client-ui-subagent` applies the same rule to the same view.
 *
 * @module @deepseek-ai/dsh-subagent
 */

import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { SubagentCatalogEntry } from './projection-types.ts'

/**
 * Overlay view carried by the `subagentCatalogOverlay` projection key, which
 * the overlay's owner plugin declares and registers. The key is absent when no
 * plugin owns an overlay.
 */
export interface SubagentCatalogOverlay {
  /** Direct children that discovery surfaces omit. */
  readonly hidden: readonly SessionId[]
  /** Replacement display labels keyed by direct-child identity. */
  readonly labels: Readonly<Record<SessionId, string>>
}

/**
 * Projection values {@link discoverableCatalog} reads. A caller's complete
 * projection values satisfy this structure whether or not the overlay key is
 * declared in its program.
 */
export interface SubagentCatalogValues {
  /** Direct children in parent catalog event order. */
  readonly subagentCatalog?: SubagentCatalogEntry[] | undefined
  /** Display overlay, when a plugin owns one. */
  readonly subagentCatalogOverlay?: SubagentCatalogOverlay | undefined
}

/**
 * Apply the display overlay to one parent's catalog for a discovery surface.
 * Hidden identities are omitted, replacement labels substitute in place, and
 * position, mode, name, and creation time are untouched. An overlay entry for
 * an identity the catalog does not list changes nothing.
 * @param values - projection values of a parent Session whose catalog is loaded.
 * @returns the catalog itself when no overlay exists or the overlay is empty; otherwise a new array.
 */
export function discoverableCatalog(
  values: SubagentCatalogValues & { readonly subagentCatalog: SubagentCatalogEntry[] },
): SubagentCatalogEntry[] {
  const { subagentCatalog: catalog, subagentCatalogOverlay: overlay } = values
  if (overlay === undefined) return catalog
  const labeled = Object.keys(overlay.labels).length > 0
  if (overlay.hidden.length === 0 && !labeled) return catalog
  const hidden = new Set(overlay.hidden)
  return catalog
    .filter(entry => !hidden.has(entry.id))
    .map((entry) => {
      const label = labeled && Object.hasOwn(overlay.labels, entry.id) ? overlay.labels[entry.id] : undefined
      return label === undefined ? entry : { ...entry, label }
    })
}
