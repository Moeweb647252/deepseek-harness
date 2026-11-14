/**
 * Discovery rows of one parent's subagent catalog: the catalog with the display
 * overlay applied. This is the browser copy of `discoverableCatalog` in
 * `@deepseek-ai/dsh-subagent`, which the client bundle cannot import because
 * client bundles take no runtime values from another plugin; a test keeps the
 * two in agreement.
 */
import type { SubagentCatalogEntry, SubagentCatalogValues } from '@deepseek-ai/dsh-subagent/client'

/**
 * Apply the display overlay to one parent's catalog rows.
 * @param values - projection values of the parent Session.
 * @returns nothing when the catalog is absent; the catalog itself when no overlay exists or the overlay is empty; otherwise the
 *   catalog without hidden identities, with replacement labels substituted in place.
 */
export function discoverableCatalog(values: SubagentCatalogValues): SubagentCatalogEntry[] | undefined {
  const catalog = values.subagentCatalog
  const overlay = values.subagentCatalogOverlay
  if (catalog === undefined || overlay === undefined) return catalog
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
