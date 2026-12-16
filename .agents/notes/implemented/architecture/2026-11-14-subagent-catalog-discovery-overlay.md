# Agent Note: Subagent catalog discovery overlay

Status: implemented

English | [中文](2026-11-14-subagent-catalog-discovery-overlay.zh.md)

## Problem

A parent that delegated many tasks lists every direct child for the lifetime of its log in the Session panel's subagent section and the `list_agents` result, with no way to stop seeing one or to rename it there. The [parent-owned catalog](../../archived/architecture/2026-09-01-parent-owned-subagent-catalog.md) is also the membership check behind authorization, sibling-name reservation, and address resolution, so removing a row from it changes who may be addressed and which names are free. A new `subagent/catalog` event version for removal would additionally take a released persistence version number, which a maintainer of the same catalog can later assign to a different meaning.

## Decision

Membership and visibility are separate facts. The catalog keeps its events and its `subagentCatalog` projection unchanged and remains the only membership source. Visibility and labels live in an optional plugin, `dsh-subagent-catalog-curation`, as two ignorable plugin records, `plugin:subagent-catalog-curation/visibility` and `plugin:subagent-catalog-curation/label`, folded into a `subagentCatalogOverlay` projection `{ hidden, labels }`. The record versions belong to the plugin, so no catalog event version is consumed.

The subagent package owns only the seam. `discoverableCatalog(values)` applies the overlay and returns the catalog itself when no overlay exists. `listDescendants()` calls it, and the Session panel applies the same rule through a copy in its own bundle, because client bundles cannot import runtime values from another plugin; a test keeps the two copies equal, so the `list_agents` result and the panel rows agree. Authorization, name reservation, and address resolution keep reading the unmodified catalog through `listChildren()`. The panel row's hide control belongs to the same `ui-subagent` bundle, which calls the Remote that the plugin's browser half mounts.

The overlay follows the catalog's own fold rules. Events below the fork-inherited offset carry no overlay, and an establishing catalog record for a child clears that child's hidden mark and label, so a re-created child is listed again under its creation label. A record that fails validation is skipped. The Remote refuses to hide a running child and accepts a repeated or inapplicable request as `changed: false`.

## Alternatives considered

**Add catalog event versions for retirement and relabel.** The catalog would then carry the operation, but the fold would drop the identity from membership, so a removed child could not be restored after a restart (`UNAUTHORIZED` on a cold prompt) and its name could be reserved again by a new sibling. The new versions would also occupy numbers that the catalog's maintainers can assign differently.

**Filter the `subagentCatalog` projection itself.** Every consumer, including the membership checks, would see the filtered list, which is the same defect as removing the identity.

**Keep hidden ids in browser storage or a sidecar file.** The model-visible `list_agents` result would then depend on state that is not in the Session log, and a second browser, a fork, or an export would disagree with it.

**Shadow `list_agents` in an agent scope.** The plugin would copy the tool's description, schema, and rendering, and drift when the original changes.

## Consequences

Uninstalling the plugin leaves its records in the log. A reader without the plugin retains and skips them, so every child is listed under its creation label and no Session becomes unreadable. A later format migration may drop plugin records, which has the same visible effect. A hidden child keeps receiving messages by identity or name and keeps its reserved name; a hidden child that is resumed by such a message runs without appearing in discovery surfaces, and the workspace tree still counts it as running because it reads the unmodified catalog.

The seam adds a filter call to `SubagentCatalog.tsx`, a hide control to `SubagentRowActions.tsx`, and the Remote mount to the plugin's browser half. A change to the catalog event versions fails the overlay fold's exhaustive switch at compile time, which forces a review of whether the new version establishes a child.
