# Agent Note：子智能体目录发现叠加层

Status: implemented

[English](2026-11-14-subagent-catalog-discovery-overlay.md) | 中文

## 问题

委派过许多任务的父会话，会在 Session 面板的子智能体分栏和 `list_agents` 结果中，在其日志存续期间列出每一个直接子智能体，既不能不再看到其中某一个，也不能在这些位置给它改名。[父级拥有的目录](../../archived/architecture/2026-09-01-parent-owned-subagent-catalog.md)同时是授权、同级名称预留和地址解析背后的成员检查，所以从中移除一行，会改变谁可以被寻址、哪些名称空闲。另外，为移除新增一个 `subagent/catalog` 事件版本，还会占用一个已发布的持久化版本号，而同一目录的维护者之后可能把它分配给另一种含义。

## 决策

成员关系和可见性是两个分开的事实。目录保持其事件和 `subagentCatalog` 投影不变，仍是唯一的成员来源。可见性和标签放在可选插件 `dsh-subagent-catalog-curation` 中，使用两种 ignorable 插件记录 `plugin:subagent-catalog-curation/visibility` 和 `plugin:subagent-catalog-curation/label`，折叠成 `subagentCatalogOverlay` 投影 `{ hidden, labels }`。记录版本属于插件，因此不消耗任何目录事件版本。

子智能体包只拥有接入点。`discoverableCatalog(values)` 应用叠加层，在没有叠加层时返回目录本身。`listDescendants()` 调用它，Session 面板在自己 bundle 中的副本里应用同一规则，因为客户端 bundle 不能从另一个插件导入运行时值；测试保证两份副本一致，因此 `list_agents` 结果和面板行保持一致。授权、名称预留和地址解析通过 `listChildren()` 继续读取未经修改的目录。面板行上的隐藏控件属于同一个 `ui-subagent` bundle，由它调用插件浏览器端挂载的 Remote。

叠加层遵循目录自己的折叠规则。fork 继承偏移之前的事件不带叠加层，某个子智能体的目录建立记录会清除它的隐藏标记和标签，因此重新创建的子智能体会以创建时的标签重新列出。校验失败的记录被跳过。Remote 拒绝隐藏正在运行的子智能体，并把重复或不适用的请求当作 `changed: false` 接受。

## 考虑过的替代方案

**为移除和重命名新增目录事件版本。** 目录就能承载这个操作，但折叠会把该身份从成员关系中去掉，于是被移除的子智能体在重启后无法恢复（冷提示得到 `UNAUTHORIZED`），它的名称也可能被新的同级重新预留。新版本还会占用目录维护者可能另作分配的编号。

**直接过滤 `subagentCatalog` 投影。** 所有消费者，包括成员检查，都会看到过滤后的列表，这与移除该身份是同一个缺陷。

**把隐藏的 id 放进浏览器存储或旁路文件。** 模型可见的 `list_agents` 结果就会依赖不在会话日志中的状态，第二个浏览器、fork 或导出都会与之不一致。

**在 Agent 作用域内遮蔽 `list_agents`。** 插件需要复制该工具的描述、schema 和渲染，原工具变化时会产生偏差。

## 影响

卸载插件会把它的记录留在日志中。没有该插件的读取方保留并跳过它们，每个子智能体都按创建时的标签列出，没有会话变得不可读。之后的格式迁移可能丢弃插件记录，可见效果相同。被隐藏的子智能体仍可按身份或名称接收消息，并保留已预留的名称；被这类消息恢复的隐藏子智能体会在发现界面不出现的情况下运行，而工作区树因为读取未经修改的目录，仍会把它计为运行中。

接入点新增 `SubagentCatalog.tsx` 中的一次过滤调用、`SubagentRowActions.tsx` 中的隐藏控件，以及插件浏览器端挂载的 Remote。目录事件版本一旦变化，叠加层折叠的穷举 switch 会在编译期失败，从而要求审阅新版本是否建立子智能体。
