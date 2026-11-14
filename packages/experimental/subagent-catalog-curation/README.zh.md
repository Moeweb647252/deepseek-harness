---
description: "可选的所有者控制：决定父会话的发现界面列出哪些直接子智能体、使用什么标签，以 ignorable 插件记录保存，不改动子智能体目录本身。"
kind: "package-reference"
---

# @deepseek-ai/dsh-subagent-catalog-curation

[English](README.md) | 中文

## 概述

用户可以把已完成的子智能体从显示会话子智能体的列表中移除，或在这些列表中重命名，而不删除子智能体的会话。这个改动保存为父会话日志中的一条记录，因此重启后仍然有效，用户不使用时不产生任何开销。子智能体仍可通过身份和名称寻址，被移除的子智能体不再出现在模型看到的 `list_agents` 中。

## 目录

- [使用本包](#use-this-package)
- [实现原理](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

本包只属于这个 fork，不属于任何随产品发布的 Bundle。用 `pnpm dsh web --patch packages/experimental/subagent-catalog-curation/cordis.patch.yml` 启用，它会插入本服务及其[浏览器端](../client-ui-subagent-catalog-curation/README.zh.md)。本服务没有配置字段。

### Remote 方法

`subagentCatalogCuration` Remote 以当前显示的父会话作为 Agent，并接收直接子智能体的会话 id。两个方法都返回 `{ changed }`：`false` 表示请求已经满足或不适用，并且没有追加任何记录。

| 方法 | 效果 |
|---|---|
| `setVisibility(agent, childSessionId, hidden)` | `true` 在发现界面中隐藏该子智能体，`false` 重新显示。隐藏父目录中没有的身份，或已隐藏的身份，返回 `changed: false`。 |
| `setLabel(agent, childSessionId, label)` | 替换该子智能体的显示标签，传 `null` 则恢复创建时的标签。与当前标签相同的标签，或对目录中没有的身份设置标签，返回 `changed: false`。 |

标签是一行去除首尾空白的可打印文本，最长 80 个字符。隐藏正在执行回合的子智能体会以 `subagent-catalog-curation/child-running` 失败，因此运行中的工作不会从发现界面消失。无效标签以 `gateway/bad-request` 失败，记录无法追加时以 `gateway/internal` 失败。父会话必须有存活的 Agent，否则 Remote 查找会在本服务运行之前拒绝调用。

### 哪些会变，哪些不变

隐藏和重命名只改变发现界面：头部菜单的行及其计数、`list_agents` 工具，以及任务看板的成员列表。目录成员关系不变。按身份或名称发送消息、中断、重启后恢复、同级名称预留，以及子智能体自己的会话，行为都与之前相同。之后同一个子智能体再次出现建立记录，例如重新创建，会以创建时的标签重新列出它。

-----

<a id="understand-the-implementation"></a>
## 实现原理

<details>
<summary>实现内部细节——点击展开</summary>

本包默认导出 `subagentCatalogCuration` Remote 服务。它注册 `subagentCatalogOverlay` 投影（状态版本 1），并通过 `appendPluginRecord` 追加两种 ignorable 插件记录：`plugin:subagent-catalog-curation/visibility`，内容为 `{ version, childId, hidden }`；`plugin:subagent-catalog-curation/label`，内容为 `{ version, childId, label }`。记录版本属于本包，不使用子智能体目录的事件版本。

投影按日志顺序折叠这些记录。与目录一样，它忽略 fork 继承偏移之前的事件，遇到载荷校验失败的记录时跳过，而不让会话失败。某个子智能体的 `subagent/catalog` 建立记录会清除它的隐藏标记和标签。对目录版本的 switch 是穷举的，因此子智能体包新增目录版本时，本包会编译失败，直到审阅完成。它的视图 `{ hidden, labels }` 在叠加层变化之前保持同一个对象引用，从而抑制无关事件引起的重新发布。

子智能体包拥有接入点：`discoverableCatalog(values)` 把叠加层应用到目录行，`listDescendants` 调用它。头部菜单在计数和渲染行之前通过自己的副本应用同一规则，因为客户端 bundle 不能从子智能体包导入运行时值。授权、名称预留和地址解析读取未经修改的 `subagentCatalog`。卸载本包会把记录留在日志中；没有本包的读取方保留并跳过它们，每个子智能体都按创建时的标签列出。

| 来源 | 内容 |
|---|---|
| [`src/index.ts`](src/index.ts) | Remote 服务及其检查 |
| [`src/projection.ts`](src/projection.ts) | 记录类型、校验和叠加层投影 |
| [`src/types.ts`](src/types.ts) | 失败详情类型 |
| [`tests/`](tests/) | 折叠、Remote、Loader 组合和卸载测试 |

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [子智能体](../../subagent/subagent/README.zh.md) — 本叠加层调整的目录和 `discoverableCatalog` 接入点。
- [子智能体列表移除](../client-ui-subagent-catalog-curation/README.zh.md) — 调用本服务的浏览器控件。
- [会话投影](../../session/session-projection/README.zh.md) — 叠加层如何到达浏览器。

<a id="model-experience"></a>
## 模型体验

### 子智能体发现列表

#### 模型看到什么

`list_agents` 的结果会省略被隐藏的子智能体及其下级，并把替换后的标签显示为行描述，取代创建时的标签。各行的名称、状态和顺序保持不变。被隐藏的子智能体仍可在 `send_message` 中通过名称或会话 id 寻址。

#### Token 影响

不增加 token。隐藏子智能体会移除列表中的一行，替换标签最长 80 个字符，因此列表增加的长度不会超过标签长度的差值。

#### KV Cache 影响

独立。列表是调用 `list_agents` 的那一轮中的工具结果；隐藏或重命名只改变之后调用的结果，不会重写更早的请求。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- **隐藏需要父会话的存活 Agent** — 嵌套子智能体的下级只有在该子智能体是存活 Agent 时才能隐藏，因为 Remote 通过 Agent 寻址父会话。
- **记录在格式迁移中只是尽力保留** — 将来的会话格式迁移可能丢弃这些插件记录，被隐藏的子智能体会重新按创建时的标签列出，但不会损坏会话。
- **浏览器尚无重命名控件** — `setLabel` 可通过 Remote 使用，菜单中还没有提供。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作背景——点击展开</summary>

无。

</details>
