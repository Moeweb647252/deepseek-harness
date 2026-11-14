---
description: "Optional owner control over which direct subagents discovery surfaces list for a parent Session and under which label, recorded as ignorable plugin records beside the unmodified subagent catalog."
kind: "package-reference"
---

# @deepseek-ai/dsh-subagent-catalog-curation

English | [中文](README.zh.md)

## Summary

A user can remove a finished subagent from the lists that show a Session's subagents, or rename it there, without deleting the subagent's Session. The change is stored as a record in the parent Session's log, so it survives a restart and costs nothing until the user uses it. The subagent stays addressable by identity and name, and the model stops seeing a removed subagent in `list_agents`.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

This package is private to this fork and not part of any shipped bundle. Enable it with `pnpm dsh web --patch packages/experimental/subagent-catalog-curation/cordis.patch.yml`, which inserts this service and its [browser half](../client-ui-subagent-catalog-curation/README.md). The service has no configuration fields.

### Remote methods

The `subagentCatalogCuration` Remote takes the displayed parent Session as its Agent and a direct child's Session id. Both methods answer `{ changed }`: `false` means the request was already satisfied or did not apply, and nothing was appended.

| Method | Effect |
|---|---|
| `setVisibility(agent, childSessionId, hidden)` | `true` hides the child from discovery surfaces, `false` shows it again. Hiding an identity the parent catalog does not list, or one already hidden, answers `changed: false`. |
| `setLabel(agent, childSessionId, label)` | Replaces the child's display label, or restores the creation label with `null`. A label equal to the current one, or any label for an unlisted identity, answers `changed: false`. |

A label is one trimmed printable line of at most 80 characters. Hiding a child that is inside a turn fails with `subagent-catalog-curation/child-running`, so live work never disappears from discovery. Invalid labels fail with `gateway/bad-request`, and a record that cannot be appended fails with `gateway/internal`. The parent Session must have a live Agent; otherwise the Remote lookup refuses the call before this service runs.

### What changes and what does not

Hiding and relabeling change only discovery surfaces: the header menu rows and their count, the `list_agents` tool, and the task board's member listing. Catalog membership does not change. Sending a message by identity or name, interrupting, resuming after a restart, name reservation among siblings, and the subagent's own Session all behave as before. A later establishing catalog record for the same child, such as a re-created child, lists it again under its creation label.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The package default-exports the `subagentCatalogCuration` Remote service. It registers the `subagentCatalogOverlay` projection (state version 1) and appends two ignorable plugin records through `appendPluginRecord`: `plugin:subagent-catalog-curation/visibility` with `{ version, childId, hidden }` and `plugin:subagent-catalog-curation/label` with `{ version, childId, label }`. The record versions belong to this package and do not use the subagent catalog's event versions.

The projection folds those records in log order. It ignores events below the fork-inherited offset, as the catalog does, and skips a record whose payload fails validation instead of failing the Session. An establishing `subagent/catalog` record for a child clears that child's hidden mark and label. The switch over catalog versions is exhaustive, so a new catalog version in the subagent package fails this package's compilation until it is reviewed. Its view `{ hidden, labels }` keeps one object reference until an overlay change, which suppresses republication for unrelated events.

The subagent package owns the seam: `discoverableCatalog(values)` applies the overlay to the catalog rows and `listDescendants` calls it. The header menu applies the same rule through its own copy before counting and rendering rows, because client bundles cannot import runtime values from the subagent package. Authorization, name reservation, and address resolution read the unmodified `subagentCatalog`. Uninstalling this package leaves the records in the log; a reader without it keeps and skips them, so every child is listed under its creation label.

| Source | Contents |
|---|---|
| [`src/index.ts`](src/index.ts) | Remote service and its checks |
| [`src/projection.ts`](src/projection.ts) | Record types, validation, and the overlay projection |
| [`src/types.ts`](src/types.ts) | Failure detail types |
| [`tests/`](tests/) | Fold, Remote, Loader composition, and uninstall tests |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Subagent](../../subagent/subagent/README.md) — the catalog this overlay adjusts and the `discoverableCatalog` seam.
- [Subagent list removal](../client-ui-subagent-catalog-curation/README.md) — the browser control that calls this service.
- [Session projection](../../session/session-projection/README.md) — how the overlay reaches the browser.

<a id="model-experience"></a>
## Model Experience

### Subagent discovery listing

#### What the model sees

The `list_agents` result omits a hidden child and its descendants, and shows a replaced label as the row description in place of the creation label. Rows keep their names, statuses, and order. A hidden child can still be addressed by its name or Session id in `send_message`.

#### Token effect

Zero added tokens. A hidden child removes its row from the listing, and a replacement label is at most 80 characters, so the listing never grows by more than the label length difference.

#### KV Cache effect

Independent. The listing is a tool result in the turn that calls `list_agents`; hiding or relabeling changes the result of later calls only and never rewrites an earlier request.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Hiding needs a live parent Agent** — a nested child's children can be hidden only while that child is a live Agent, because the Remote addresses the parent through its Agent.
- **Records are best-effort across format migrations** — a future Session format migration may drop the plugin records, which lists hidden children again under their creation labels without damaging the Session.
- **No relabel control in the browser yet** — `setLabel` is available through the Remote and not yet offered in the menu.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
