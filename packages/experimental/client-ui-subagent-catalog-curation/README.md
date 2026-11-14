---
description: "Browser half of subagent catalog curation: mounts the Remote that the client subagent row's hide control calls."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-subagent-catalog-curation

English | [中文](README.zh.md)

## Summary

This package mounts the `subagentCatalogCuration` Remote for the browser. The row control it serves lives in the [subagent package](../../client/ui-subagent/README.md): a hide button on each Session-panel subagent row. Without this package the Remote namespace is absent, the row keeps only its open control, and the discovery overlay stays empty.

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

This package is private to this fork. Enable it with `pnpm dsh web --patch packages/experimental/subagent-catalog-curation/cordis.patch.yml`, which inserts this package beside its [Host service](../subagent-catalog-curation/README.md). It has no configuration fields.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The plugin mounts the generated `subagentCatalogCuration` Remote and keeps it for the plugin's lifetime. The Client context then carries the `remote.subagentCatalogCuration` namespace; `@deepseek-ai/dsh-client-ui-subagent` injects it and calls `setVisibility(parent, child, true)` from the row's hide control.

| Source | Contents |
|---|---|
| [`src/client/index.ts`](src/client/index.ts) | Client plugin entry that binds the generated Remote descriptors |
| [`src/client/mount.ts`](src/client/mount.ts) | Remote mount and its disposer |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Subagent catalog curation](../subagent-catalog-curation/README.md) — the Host service that records the hide request.
- [Subagent package](../../client/ui-subagent/README.md) — the Session panel rows that expose the control.

<a id="model-experience"></a>
## Model Experience

Indirectly, through the Host subagent catalog curation service: hide requests reach it as Remote calls, and it records them and owns the model-visible `list_agents` listing.

#### KV Cache effect

Independent. Mounting the Remote makes no model request; the Host service owns the record and the later listing.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Mount only** — this package contributes no UI of its own; the control and its failure state belong to the subagent row.
- **Parent must be live** — hiding a nested row needs the nested parent to be a live Agent.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
